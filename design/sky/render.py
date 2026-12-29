"""Dựng ảnh trời cho frontend từ ảnh toàn cảnh CC0 của Poly Haven.

    python design/sky/render.py <thư mục chứa *.jpg toàn cảnh> frontend/public/sky [tên cảnh ...]

Tải ảnh gốc: https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/<tên>.jpg
Mỗi cảnh là một góc máy phối cảnh: (yaw, pitch, hfov) tính bằng độ.
"""
import pathlib
import sys

import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None

# tên file: (ảnh gốc, yaw, pitch, hfov, rộng, cao, kiểu chỉnh màu)
SCENES = {
    "clear": ("golden_gate_hills", 282, 25, 82, 2560, 1500, "day"),
    "clear-tall": ("golden_gate_hills", 292, 27, 50, 1080, 1900, "day"),
    "possible": ("rosendal_plains_2", 203, 35, 82, 2560, 1500, "day"),
    "possible-tall": ("rosendal_plains_2", 214, 32, 50, 1080, 1900, "day"),
    "likely": ("overcast_soil_puresky", 110, 30, 82, 2560, 1500, "rain"),
    "likely-tall": ("overcast_soil_puresky", 112, 34, 50, 1080, 1900, "rain"),
    "tomorrow": ("evening_road_01_puresky", 205, 25, 92, 2560, 1000, "day"),
    "week": ("rosendal_plains_2", 335, 31, 92, 2560, 1000, "day"),
    "history": ("clarens_midday", 270, 31, 88, 2560, 1000, "day"),
    "models": ("citrus_orchard_puresky", 240, 32, 92, 2560, 1000, "dusk"),
    "about": ("golden_gate_hills", 116, 19, 78, 2560, 1300, "day"),
}


def load(path):
    image = Image.open(path)
    image.draft("RGB", (12288, 6144))
    return np.asarray(image.convert("RGB"))


def render(pano, yaw, pitch, hfov, width, height):
    focal = (width / 2) / np.tan(np.radians(hfov) / 2)
    rows = []
    for top in range(0, height, 250):  # theo dải để không tốn bộ nhớ
        x, y = np.meshgrid(
            np.arange(width) - width / 2 + 0.5,
            np.arange(top, min(top + 250, height)) - height / 2 + 0.5,
        )
        ray = np.stack([x / focal, -y / focal, np.ones_like(x)], -1)
        ray /= np.linalg.norm(ray, axis=-1, keepdims=True)
        p, t = np.radians(pitch), np.radians(yaw)
        up = ray[..., 1] * np.cos(p) + ray[..., 2] * np.sin(p)
        fwd = -ray[..., 1] * np.sin(p) + ray[..., 2] * np.cos(p)
        side = ray[..., 0] * np.cos(t) + fwd * np.sin(t)
        fwd = -ray[..., 0] * np.sin(t) + fwd * np.cos(t)
        h, w = pano.shape[:2]
        u = (np.arctan2(side, fwd) / (2 * np.pi) + 0.5) * w - 0.5
        v = (0.5 - np.arcsin(np.clip(up, -1, 1)) / np.pi) * h - 0.5
        u0, v0 = np.floor(u).astype(int), np.clip(np.floor(v).astype(int), 0, h - 2)
        fu, fv = (u - u0)[..., None], (v - v0)[..., None]

        def at(i, j):
            return pano[j, i % w].astype(np.float32)

        rows.append(
            (at(u0, v0) * (1 - fu) + at(u0 + 1, v0) * fu) * (1 - fv)
            + (at(u0, v0 + 1) * (1 - fu) + at(u0 + 1, v0 + 1) * fu) * fv
        )
    return np.concatenate(rows)


def grade(rgb, mood):
    a = rgb / 255
    light = (a @ [0.299, 0.587, 0.114])[..., None]
    if mood == "rain":  # xám trung tính -> xanh thép
        curve = np.clip((light - 0.14) * 1.25, 0, 1)
        low, high = np.array([0.05, 0.13, 0.25]), np.array([0.66, 0.78, 0.88])
        a = 0.12 * a + 0.88 * (low + (high - low) * curve)
    elif mood == "dusk":
        a = light + (a - light) * 1.15
        a = a * np.array([0.66, 0.90, 1.04])
    else:
        a = light + (a - light) * 1.10
        a = a * np.array([0.98, 1.0, 1.04])
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))


def main(source, target, *only):
    target = pathlib.Path(target)
    current = None
    for name, (pano, yaw, pitch, fov, w, h, mood) in sorted(
        SCENES.items(), key=lambda item: item[1][0]
    ):
        if only and name not in only:
            continue
        if current != pano:
            data, current = None, pano
            data = load(pathlib.Path(source) / f"{pano}.jpg")
        image = grade(render(data, yaw, pitch, fov, w, h), mood)
        image.save(target / f"{name}.webp", quality=86, method=5)
        small = image.resize((w * 5 // 9, h * 5 // 9), Image.LANCZOS)
        small.filter(ImageFilter.UnsharpMask(1, 40)).save(
            target / f"{name}-s.webp", quality=84, method=5
        )
        print(name, (target / f"{name}.webp").stat().st_size // 1024, "kB", flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:])
