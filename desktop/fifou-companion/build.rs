use std::{fs, path::PathBuf};

fn write_placeholder_icon() {
    let manifest = PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR"));
    let icon_dir = manifest.join("icons");
    fs::create_dir_all(&icon_dir).expect("create icon directory");
    let icon_path = icon_dir.join("icon.ico");

    // A small generated violet FIFOU placeholder icon. The final branded artwork
    // can replace it without changing the build pipeline.
    let width: u32 = 32;
    let height: u32 = 32;
    let mut pixels = Vec::with_capacity((width * height * 4) as usize);
    for y in (0..height).rev() {
        for x in 0..width {
            let dx = x as i32 - 15;
            let dy = y as i32 - 15;
            let inside = dx * dx + dy * dy <= 14 * 14;
            let glyph = (x >= 9 && x <= 22 && y >= 7 && y <= 24)
                && ((y >= 7 && y <= 11) || (x >= 9 && x <= 13 && y >= 7 && y <= 24)
                    || (y >= 15 && y <= 18 && x >= 9 && x <= 19));
            let (b, g, r, a) = if glyph && inside {
                (255u8, 255u8, 255u8, 255u8)
            } else if inside {
                (190u8, 90u8, 125u8, 255u8)
            } else {
                (0u8, 0u8, 0u8, 0u8)
            };
            pixels.extend_from_slice(&[b, g, r, a]);
        }
    }

    let mut mask = vec![0u8; ((width + 31) / 32 * 4 * height) as usize];
    let image_size = 40u32 + pixels.len() as u32 + mask.len() as u32;
    let mut icon = Vec::with_capacity(22 + image_size as usize);
    icon.extend_from_slice(&0u16.to_le_bytes()); // reserved
    icon.extend_from_slice(&1u16.to_le_bytes()); // icon
    icon.extend_from_slice(&1u16.to_le_bytes()); // one image
    icon.push(width as u8);
    icon.push(height as u8);
    icon.push(0); // palette
    icon.push(0);
    icon.extend_from_slice(&1u16.to_le_bytes());
    icon.extend_from_slice(&32u16.to_le_bytes());
    icon.extend_from_slice(&image_size.to_le_bytes());
    icon.extend_from_slice(&22u32.to_le_bytes());

    icon.extend_from_slice(&40u32.to_le_bytes()); // BITMAPINFOHEADER
    icon.extend_from_slice(&(width as i32).to_le_bytes());
    icon.extend_from_slice(&((height * 2) as i32).to_le_bytes());
    icon.extend_from_slice(&1u16.to_le_bytes());
    icon.extend_from_slice(&32u16.to_le_bytes());
    icon.extend_from_slice(&0u32.to_le_bytes());
    icon.extend_from_slice(&(pixels.len() as u32).to_le_bytes());
    icon.extend_from_slice(&0i32.to_le_bytes());
    icon.extend_from_slice(&0i32.to_le_bytes());
    icon.extend_from_slice(&0u32.to_le_bytes());
    icon.extend_from_slice(&0u32.to_le_bytes());
    icon.extend_from_slice(&pixels);
    icon.append(&mut mask);

    fs::write(icon_path, icon).expect("write generated icon");
}

fn main() {
    write_placeholder_icon();
    tauri_build::build()
}
