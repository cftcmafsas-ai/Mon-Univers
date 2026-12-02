import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type Job = {
  id: string;
  owner_id: string;
  app_id: string;
  app_slug: string;
  title: string;
  prompt: string;
  interval_minutes: number;
  next_run_at: string;
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function constantTimeEqual(a: string, b: string): boolean {
  const length = Math.max(a.length, b.length);
  let mismatch = a.length ^ b.length;
  for (let i = 0; i < length; i++) {
    mismatch |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return mismatch === 0;
}

async function generateScheduledResponse(prompt: string, title: string, apiKey: string): Promise<{ text: string; tokens: number | null }> {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: "Tu es l'assistant de Mon Univers. Tu produis une réponse utile en français à une automatisation planifiée. Tu es en mode planification sans outils : tu ne peux ni lire ni modifier les données des applications, ni envoyer de fichier, ni effectuer une action. Si la demande implique une écriture, une suppression ou une opération sur une application, explique clairement que l'utilisateur devra reprendre la conversation et confirmer l'action dans Mon Univers. Ne prétends jamais qu'une action a été exécutée."
          }]
        },
        contents: [{
          role: "user",
          parts: [{ text: "Automatisation : " + title + "\n\nConsigne planifiée :\n" + prompt }]
        }]
      })
    }
  );
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data !== "object") {
    throw new Error("Gemini n'a pas pu produire le résultat planifié.");
  }
  const root = data as Record<string, unknown>;
  const candidates = Array.isArray(root.candidates) ? root.candidates : [];
  const candidate = candidates[0] as Record<string, unknown> | undefined;
  const content = candidate?.content as Record<string, unknown> | undefined;
  const parts = Array.isArray(content?.parts) ? content.parts : [];
  const text = parts
    .filter((part): part is Record<string, unknown> => !!part && typeof part === "object")
    .map((part) => typeof part.text === "string" ? part.text : "")
    .join("")
    .trim();
  if (!text) throw new Error("Gemini a renvoyé une réponse vide.");
  const usage = root.usageMetadata as Record<string, unknown> | undefined;
  return { text, tokens: typeof usage?.totalTokenCount === "number" ? usage.totalTokenCount : null };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "Méthode non autorisée." });

  const expectedSecret = Deno.env.get("AI_JOBS_RUNNER_SECRET") ?? "";
  const suppliedSecret = req.headers.get("x-job-secret") ?? "";
  if (expectedSecret.length < 32 || !constantTimeEqual(expectedSecret, suppliedSecret)) {
    return json(401, { ok: false, error: "Authentification du planificateur refusée." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  if (!supabaseUrl || !serviceRoleKey || !geminiKey) {
    return json(503, { ok: false, error: "Configuration serveur du planificateur incomplète." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const now = new Date();
  const { data: dueJobs, error: listError } = await admin
    .from("ai_jobs")
    .select("id, owner_id, app_id, app_slug, title, prompt, interval_minutes, next_run_at")
    .eq("enabled", true)
    .lte("next_run_at", now.toISOString())
    .order("next_run_at", { ascending: true })
    .limit(20);

  if (listError) {
    console.error("ai-jobs-runner: lecture des tâches impossible", listError);
    return json(500, { ok: false, error: "Impossible de charger les automatisations arrivées à échéance." });
  }

  let processed = 0;
  let failed = 0;
  let skipped = 0;

  for (const rawJob of dueJobs ?? []) {
    const job = rawJob as Job;
    const nextRun = new Date(Date.now() + Math.max(15, job.interval_minutes) * 60_000).toISOString();

    // Claim atomique : une seule invocation peut réserver cette échéance.
    const { data: claimed, error: claimError } = await admin
      .from("ai_jobs")
      .update({ last_run_at: now.toISOString(), next_run_at: nextRun })
      .eq("id", job.id)
      .eq("enabled", true)
      .eq("next_run_at", job.next_run_at)
      .select("id")
      .maybeSingle();

    if (claimError || !claimed) {
      if (claimError) console.error("ai-jobs-runner: réservation impossible", job.id, claimError);
      skipped++;
      continue;
    }

    const { data: access, error: accessError } = await admin
      .from("app_access")
      .select("id")
      .eq("user_id", job.owner_id)
      .eq("app_id", job.app_id)
      .maybeSingle();

    if (accessError || !access) {
      await admin.from("ai_jobs").update({ enabled: false }).eq("id", job.id);
      await admin.from("ai_job_runs").insert({
        job_id: job.id,
        owner_id: job.owner_id,
        app_id: job.app_id,
        app_slug: job.app_slug,
        status: "skipped",
        error_message: "Accès à l'application retiré : automatisation désactivée."
      });
      skipped++;
      continue;
    }

    const { data: run, error: runError } = await admin
      .from("ai_job_runs")
      .insert({
        job_id: job.id,
        owner_id: job.owner_id,
        app_id: job.app_id,
        app_slug: job.app_slug,
        status: "running",
        started_at: new Date().toISOString()
      })
      .select("id")
      .single();

    if (runError || !run) {
      console.error("ai-jobs-runner: journalisation du lancement impossible", job.id, runError);
      failed++;
      continue;
    }

    let conversationId: string | null = null;
    try {
      const { data: conversation, error: conversationError } = await admin
        .from("ai_conversations")
        .insert({
          owner_id: job.owner_id,
          app_slug: job.app_slug,
          title: "Automatisation : " + job.title
        })
        .select("id")
        .single();
      if (conversationError || !conversation) throw new Error("Impossible de créer la conversation de l'automatisation.");
      conversationId = conversation.id;

      const scheduledPrompt = "Cette demande provient de l'automatisation planifiée « " + job.title + " ».\n\n" + job.prompt;
      const { error: userMessageError } = await admin.from("ai_messages").insert({
        conversation_id: conversationId,
        owner_id: job.owner_id,
        role: "user",
        content: scheduledPrompt
      });
      if (userMessageError) throw new Error("Impossible d'enregistrer la consigne planifiée.");

      const generated = await generateScheduledResponse(job.prompt, job.title, geminiKey);
      const { error: assistantMessageError } = await admin.from("ai_messages").insert({
        conversation_id: conversationId,
        owner_id: job.owner_id,
        role: "assistant",
        content: generated.text,
        tools_used: [],
        iterations: 1,
        tokens_used: generated.tokens
      });
      if (assistantMessageError) throw new Error("Impossible d'enregistrer la réponse planifiée.");

      await admin.from("ai_conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", conversationId)
        .eq("owner_id", job.owner_id);

      await admin.from("ai_job_runs").update({
        conversation_id: conversationId,
        status: "succeeded",
        output: generated.text,
        finished_at: new Date().toISOString()
      }).eq("id", run.id);
      processed++;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erreur inconnue pendant l'automatisation.";
      console.error("ai-jobs-runner: exécution échouée", job.id, message);
      await admin.from("ai_job_runs").update({
        conversation_id: conversationId,
        status: "failed",
        error_message: message.slice(0, 1000),
        finished_at: new Date().toISOString()
      }).eq("id", run.id);
      failed++;
    }
  }

  return json(200, { ok: true, processed, failed, skipped });
});
