# -*- coding: utf-8 -*-
"""
PackMaker - Desktop Server (Electron Edition)
Local backend for PackMaker desktop application.
Adapted from the original PackMaker web version.
"""

import os
import sys

if sys.stdout is None:
    sys.stdout = open(os.devnull, 'w', encoding='utf-8')
if sys.stderr is None:
    sys.stderr = open(os.devnull, 'w', encoding='utf-8')
import shutil
import json
import re
import uuid
import threading
import datetime
import random
import time
import argparse
from functools import wraps

from flask import (
    Flask, render_template, request, send_file,
    jsonify, send_from_directory, redirect
)
from PIL import Image, ImageOps, ImageEnhance
import colorsys

# ─── PATH CONFIGURATION ────────────────────────────────────────────────────────
if getattr(sys, 'frozen', False):
    CURRENT_DIR = os.path.dirname(sys.executable)
else:
    CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(CURRENT_DIR)

# Locate assets (packaged resourcesPath, env override, or local dev folder)
def find_assets_dir():
    env_assets = os.environ.get('PACKMAKER_ASSETS_DIR')
    if env_assets and os.path.isdir(os.path.join(env_assets, 'static', 'library')):
        return os.path.abspath(env_assets)
    candidates = [
        CURRENT_DIR,
        os.path.dirname(CURRENT_DIR),
        os.path.join(PARENT_DIR, 'PackMaker Web'),
    ]
    for c in candidates:
        if os.path.isdir(os.path.join(c, 'static', 'library')):
            return os.path.abspath(c)
    return CURRENT_DIR

ASSETS_DIR = find_assets_dir()
DATA_DIR = os.environ.get('PACKMAKER_DATA_DIR') or CURRENT_DIR
STATIC_DIR = os.path.join(ASSETS_DIR, 'static')
TEMPLATES_DIR = os.path.join(ASSETS_DIR, 'templates')
BASE_PACK_PATH = os.path.join(ASSETS_DIR, 'pack_exemple')
LIBRARY_PACKS_DIR = os.path.join(ASSETS_DIR, 'library_packs')
LIB_PATH = os.path.join(STATIC_DIR, 'library')
SKINS_DIR = os.path.join(ASSETS_DIR, 'skins')

BUILD_TEMP_DIR = os.path.join(DATA_DIR, 'build_temp')
FINISH_DIR = os.path.join(DATA_DIR, 'pack_finis')
UPLOADS_TEMP_DIR = os.path.join(DATA_DIR, 'uploads_temp')
UPLOAD_TTL_SECONDS = 3600

os.makedirs(BUILD_TEMP_DIR, exist_ok=True)
os.makedirs(FINISH_DIR, exist_ok=True)
os.makedirs(UPLOADS_TEMP_DIR, exist_ok=True)

# ─── MINECRAFT PATH HELPER ─────────────────────────────────────────────────────
def get_minecraft_resourcepacks_dir():
    appdata = os.environ.get('APPDATA')
    if appdata:
        mc_dir = os.path.join(appdata, '.minecraft')
        if os.path.isdir(mc_dir):
            rp_dir = os.path.join(mc_dir, 'resourcepacks')
            os.makedirs(rp_dir, exist_ok=True)
            return rp_dir
    home = os.path.expanduser('~')
    mc_dir = os.path.join(home, '.minecraft')
    if os.path.isdir(mc_dir):
        rp_dir = os.path.join(mc_dir, 'resourcepacks')
        os.makedirs(rp_dir, exist_ok=True)
        return rp_dir
    return None

# ─── FLASK APPLICATION ─────────────────────────────────────────────────────────
app = Flask(
    __name__,
    template_folder=TEMPLATES_DIR,
    static_folder=STATIC_DIR
)
app.config['SECRET_KEY'] = 'packmaker-desktop-local-secret'
app.config['MAX_CONTENT_LENGTH'] = 60 * 1024 * 1024

@app.after_request
def inject_desktop_integration(response):
    # Automatically inject desktop_integration.js into HTML responses
    if response.status_code == 200 and response.content_type.startswith('text/html'):
        try:
            html = response.get_data(as_text=True)
            if '</body>' in html and '/desktop_integration.js' not in html:
                snippet = '<script src="/desktop_integration.js"></script>\n</body>'
                response.set_data(html.replace('</body>', snippet, 1))
        except Exception:
            pass
    return response

# ─── PACK CODE DEFINITIONS ────────────────────────────────────────────────────
_PACK_CODE_MODE = {'rush': 'R', 'bedwars': 'B', 'tower': 'T', 'uhc': 'U', 'all': 'A'}
_PACK_CODE_CAT = {
    'epees': 'e', 'epees_diamant': 'z', 'epees_fer': 'y',
    'pioches': 'p', 'pommes_or': 'a', 'pommes': 'm',
    'outils': 'q', 'sceaux': 'k', 'arcs': 'w', 'fishing_rod': 'f', 'bobber': 'd',
    'obsidian': 'o', 'sandstone': 's', 'briques': 'b', 'tnt': 't',
    'coeurs': 'c', 'hotbar': 'h', 'viseur': 'v', 'particules': 'x', 'break': 'K',
    'armures': 'r', 'uhc_armures': 'i',
    'ores': 'j', 'stones': 'n', 'leaves': 'l', 'planks': 'g',
    'laine': 'm', 'endstone': 'w', 'cisailles': 'f',
    'lingots_fer': 'j', 'lingots_or': 'n', 'diamants': 'l', 'emeraudes': 'u',
    'armures_diamant': 'i', 'armures_fer': 'k', 'armures_cuir': 'd',
    'epees_bois': 'r', 'epees_pierre': 'o',
}
_PACK_CODE_CAT_UHC_LINGOTS = {
    'lingots_fer': 'r', 'lingots_or': 'u', 'diamants': 'b', 'emeraudes': 't',
}
_FOLDER_CATS = {
    'outils', 'sceaux', 'arcs', 'fishing_rod', 'ores', 'stones', 'leaves',
    'planks', 'uhc_armures', 'laine', 'armures_diamant', 'armures_fer', 'break'
}
_PACK_CODE_CAT_ALL = {
    'epees': 'e', 'epees_diamant': 'z', 'epees_fer': 'y', 'epees_bois': 'R', 'epees_pierre': 'P',
    'pioches': 'p', 'pommes_or': 'a', 'pommes': 'm',
    'outils': 'q', 'sceaux': 'k', 'arcs': 'w', 'fishing_rod': 'f', 'cisailles': 'C', 'bobber': 'd',
    'lingots_fer': 'j', 'lingots_or': 'n', 'diamants': 'l', 'emeraudes': 'u',
    'obsidian': 'o', 'sandstone': 's', 'briques': 'b', 'tnt': 't',
    'laine': 'M', 'endstone': 'E',
    'ores': 'J', 'stones': 'N', 'leaves': 'L', 'planks': 'g',
    'coeurs': 'c', 'hotbar': 'h', 'viseur': 'v', 'particules': 'x', 'break': 'K',
    'armures': 'r', 'armures_fer': 'F', 'armures_diamant': 'D', 'armures_cuir': 'Q',
}
_PREFIX_CATS = {'obsidian', 'sandstone', 'briques', 'tnt', 'armures'}
_OVERLAY_BITS = [
    ('blacksky', 1), ('clear_hotbar', 2), ('gamma', 4), ('low_fire', 8),
    ('minecon', 16), ('no_glint', 32), ('blue_overlay', 64),
    ('numero_protection', 128),
]

def encode_pack_code(mode, selection, custom_colors=None, base_pack_slug=None):
    mode_char = _PACK_CODE_MODE.get(mode)
    if not mode_char:
        return None
    code = mode_char
    if mode == 'all':
        cat_codes = dict(_PACK_CODE_CAT_ALL)
    else:
        cat_codes = dict(_PACK_CODE_CAT)
        if mode == 'uhc':
            cat_codes.update(_PACK_CODE_CAT_UHC_LINGOTS)
    for cat, ch in cat_codes.items():
        val = selection.get(cat)
        if not val:
            continue
        if cat in _FOLDER_CATS:
            num = str(val)
        elif cat in _PREFIX_CATS:
            num = re.sub(r'\.png$', '', str(val)).split('_')[0]
        elif cat == 'viseur':
            m = re.search(r'\d+', str(val))
            num = m.group() if m else ''
        else:
            num = re.sub(r'\.png$', '', str(val)).split('_')[0]
        if num.isdigit():
            code += ch + num
    mask = 0
    for ov, bit in _OVERLAY_BITS:
        if ov in (selection.get('overlays') or []):
            mask |= bit
    sky_num = re.sub(r'^sky_', '', selection.get('sky') or '') or '0'

    color_section = ''
    if custom_colors:
        for cat, ch in cat_codes.items():
            c = custom_colors.get(cat)
            if not c:
                continue
            hex_color = str(c.get('color', '#ffffff')).lstrip('#').lower().zfill(6)
            intensity = int(round(c.get('intensity', 100)))
            if hex_color == 'ffffff' and intensity == 100:
                continue
            color_section += ch + hex_color + str(intensity).zfill(3)

    base = f"{code}-{mask:X}-{sky_num}"
    result = f"{base}-{color_section}" if color_section else base
    if base_pack_slug:
        import base64 as _b64
        encoded_slug = _b64.b64encode(base_pack_slug.encode('utf-8')).decode('ascii')
        result += '~' + encoded_slug
    return result

def _decode_pack_code(code):
    if not code:
        return None, {}
    code = code.strip().split('~')[0]
    if len(code) < 3 or '-' not in code:
        return None, {}
    MODE_INV = {v: k for k, v in _PACK_CODE_MODE.items()}
    mode = MODE_INV.get(code[0])
    if not mode:
        return None, {}
    if mode == 'bedwars':
        char_cat = {
            'e':'epees','z':'epees_diamant','y':'epees_fer','r':'epees_bois','o':'epees_pierre',
            'p':'pioches','a':'pommes_or','m':'laine','f':'cisailles','w':'endstone',
            'j':'lingots_fer','n':'lingots_or','l':'diamants','u':'emeraudes',
            'i':'armures_diamant','k':'armures_fer','d':'armures_cuir',
            's':'sandstone','b':'briques','t':'tnt','g':'planks','q':'outils',
            'c':'coeurs','h':'hotbar','v':'viseur','x':'particules','K':'break',
        }
    elif mode == 'uhc':
        char_cat = {
            'e':'epees','z':'epees_diamant','y':'epees_fer',
            'p':'pioches','a':'pommes_or','m':'pommes',
            'q':'outils','k':'sceaux','w':'arcs','f':'fishing_rod','d':'bobber',
            'j':'ores','n':'stones','l':'leaves','g':'planks','i':'uhc_armures',
            'c':'coeurs','h':'hotbar','v':'viseur','x':'particules','K':'break',
            'r':'lingots_fer','u':'lingots_or','b':'diamants','t':'emeraudes',
        }
    elif mode == 'all':
        char_cat = {v: k for k, v in _PACK_CODE_CAT_ALL.items()}
    else:
        char_cat = {
            'e':'epees','z':'epees_diamant','y':'epees_fer',
            'p':'pioches','a':'pommes_or','m':'pommes',
            'q':'outils','k':'sceaux','w':'arcs','f':'fishing_rod','d':'bobber',
            'o':'obsidian','s':'sandstone','b':'briques','t':'tnt','g':'planks',
            'j':'lingots_fer','n':'lingots_or','l':'diamants','u':'emeraudes',
            'c':'coeurs','h':'hotbar','v':'viseur','x':'particules','K':'break',
            'r':'armures','i':'uhc_armures',
        }
    parts = code.split('-', 3)
    cat_section = parts[0][1:]
    overlay_mask = int(parts[1], 16) if len(parts) > 1 else 0
    sky_num = parts[2].strip() if len(parts) > 2 else '0'
    sel = {}
    i = 0
    while i < len(cat_section):
        ch = cat_section[i]; i += 1
        num = ''
        while i < len(cat_section) and cat_section[i].isdigit():
            num += cat_section[i]; i += 1
        if num and ch in char_cat:
            sel[char_cat[ch]] = num
    sel['overlays'] = [ov for ov, bit in _OVERLAY_BITS if overlay_mask & bit]
    if sky_num and sky_num != '0':
        sel['sky'] = sky_num
    return mode, sel

# ─── COLORIZATION LOGIC ───────────────────────────────────────────────────────
def copy_and_color(src, dest, cat_id, custom_colors, warnings=None):
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    color_data = custom_colors.get(cat_id, '#ffffff')
    if isinstance(color_data, dict):
        color_hex = color_data.get('color', '#ffffff')
        intensity = color_data.get('intensity', 100)
    else:
        color_hex = color_data
        intensity = 100

    if color_hex.lower() != '#ffffff' or intensity != 100:
        try:
            img = Image.open(src)
            img = colorize_texture(img, color_hex, intensity, cat_id)
            img.save(dest)
        except Exception as e:
            print(f"Error colorizing {src}: {e}")
            if warnings is not None and cat_id not in warnings:
                warnings.append(cat_id)
            shutil.copy2(src, dest)
    else:
        shutil.copy2(src, dest)

def colorize_texture(image, color_hex, intensity=100, cat_id=None):
    if not color_hex or (color_hex.lower() == '#ffffff' and intensity == 100):
        return image

    if image.mode != 'RGBA':
        image = image.convert('RGBA')

    color_hex = color_hex.lstrip('#')
    target_rgb = tuple(int(color_hex[i:i+2], 16) for i in (0, 2, 4))

    is_item = cat_id in [
        'epees', 'epees_diamant', 'epees_fer', 'epees_bois', 'epees_pierre',
        'pioches', 'pommes', 'pommes_or', 'armures_cuir', 'armures_fer',
        'armures_diamant', 'uhc_armures_fer', 'uhc_armures_diamant'
    ]

    if is_item:
        th, ts, tv = colorsys.rgb_to_hsv(target_rgb[0]/255.0, target_rgb[1]/255.0, target_rgb[2]/255.0)
        pixels = image.load()
        for y in range(image.height):
            for x in range(image.width):
                r, g, b, a = pixels[x, y]
                if a > 0:
                    h, s, v = colorsys.rgb_to_hsv(r/255.0, g/255.0, b/255.0)
                    is_wood = (cat_id != 'pommes_or') and (0.03 <= h <= 0.12 and s >= 0.12)
                    if not is_wood:
                        new_h = th
                        factor = intensity / 100.0
                        metal_ratio = max(0.0, 1.0 - s / 0.15)
                        blended_s = metal_ratio * ts + (1.0 - metal_ratio) * s * (ts + 0.4)
                        new_s = min(1.0, max(0.0, blended_s * factor))
                        new_v = v
                        if factor > 1.0:
                            new_v = min(1.0, v * (1 + (factor - 1.0) * 0.2))
                        if new_s < ts * 0.5:
                            new_s = min(1.0, ts * 0.5 * factor)
                        nr, ng, nb = colorsys.hsv_to_rgb(new_h, new_s, new_v)
                        pixels[x, y] = (int(nr*255), int(ng*255), int(nb*255), a)
        return image
    else:
        r, g, b, a = image.split()
        gray = image.convert('L')
        if cat_id == 'obsidian':
            gray = ImageEnhance.Brightness(gray).enhance(3.5)
            gray = gray.point(lambda px: min(255, px))
            gray = ImageEnhance.Contrast(gray).enhance(1.4)
        else:
            gray = ImageEnhance.Contrast(gray).enhance(1.2)

        colorized_rgb = ImageOps.colorize(gray, black=(0,0,0), white=(255,255,255), mid=target_rgb)
        sat_factor = intensity / 100.0
        colorized_rgb = ImageEnhance.Color(colorized_rgb).enhance(sat_factor * 1.5)
        if sat_factor > 1.5:
            colorized_rgb = ImageEnhance.Contrast(colorized_rgb).enhance(1 + (sat_factor - 1.5) * 0.2)
        return Image.merge('RGBA', (colorized_rgb.split()[0], colorized_rgb.split()[1], colorized_rgb.split()[2], a))

# ─── CATEGORY & STRUCTURE DEFINITIONS ─────────────────────────────────────────
STRUCTURE = {
    "ITEMS": ["epees", "pioches", "pommes_or"],
    "LINGOTS": ["lingots_fer", "lingots_or", "diamants", "emeraudes"],
    "BLOCS": ["obsidian", "sandstone", "tnt"],
    "PARTICULES": ["particules"],
    "GUI": ["coeurs", "hotbar", "viseur"],
    "ARMURE": ["armures"],
    "AVANCÉ": ["overlays", "skys"]
}

STRUCTURE_TOWER = {
    "ITEMS": ["epees", "pioches", "pommes_or"],
    "BLOCS": ["briques"],
    "PARTICULES": ["particules"],
    "GUI": ["coeurs", "hotbar", "viseur"],
    "ARMURE": ["armures"],
    "AVANCÉ": ["overlays", "skys"]
}

MAPPING = {
    "epees": "assets/minecraft/textures/items/iron_sword.png",
    "pioches": "assets/minecraft/textures/items/iron_pickaxe.png",
    "pommes_or": "assets/minecraft/textures/items/apple_golden.png",
    "obsidian": "assets/minecraft/textures/blocks/obsidian.png",
    "briques": "assets/minecraft/textures/blocks/brick.png",
    "particules": "assets/minecraft/textures/particle/particles.png",
    "coeurs": "assets/minecraft/textures/gui/icons.png",
    "hotbar": "assets/minecraft/textures/gui/widgets.png",
    "viseur": "assets/minecraft/textures/gui/icons.png",
    "sandstone": "MULTI",
    "tnt": "assets/minecraft/textures/blocks/tnt_side.png",
    "armures": "MULTI"
}

SWORD_VARIANTS = [
    "assets/minecraft/textures/items/iron_sword.png",
    "assets/minecraft/textures/items/diamond_sword.png",
    "assets/minecraft/textures/items/gold_sword.png",
    "assets/minecraft/textures/items/stone_sword.png",
    "assets/minecraft/textures/items/wood_sword.png",
]

MULTI_TEXTURE_CATS = {"outils", "sceaux", "arcs", "fishing_rod", "ores", "stones", "leaves", "planks", "uhc_armures"}
MULTI_TEXTURE_LIB_FOLDER = {"fishing_rod": "cannes_a_peche"}
MULTI_TEXTURE_DISPLAY = {
    "outils": ["iron_pickaxe.png", "diamond_pickaxe.png", "stone_pickaxe.png", "wood_pickaxe.png", "wooden_pickaxe.png"],
    "sceaux": ["bucket_lava.png", "bucket_water.png", "bucket_empty.png", "bucket.png"],
    "arcs": ["bow_pulling_0.png", "bow_pulling_1.png", "bow_pulling_2.png"],
    "fishing_rod": ["fishing_rod_uncast.png", "fishing_rod_cast.png"],
    "ores": ["diamond_ore.png", "iron_ore.png", "gold_ore.png", "coal_ore.png", "lapis_ore.png", "emerald_ore.png", "redstone_ore.png"],
    "stones": ["cobblestone.png", "stone.png"],
    "leaves": ["leaves_oak.png", "leaves_spruce.png", "leaves_birch.png", "oak_leaves.png", "spruce_leaves.png", "birch_leaves.png"],
    "planks": ["planks_oak.png", "planks_spruce.png", "planks_birch.png", "oak_planks.png", "spruce_planks.png", "birch_planks.png"],
    "uhc_armures": ["diamond_layer_1.png", "diamond_layer_2.png", "iron_layer_1.png", "iron_layer_2.png"],
}

_LINGOTS_CATS = ["lingots_fer", "lingots_or", "diamants", "emeraudes"]
_LINGOTS_SINGLE_MAPPING = {
    "lingots_fer": "assets/minecraft/textures/items/iron_ingot.png",
    "lingots_or": "assets/minecraft/textures/items/gold_ingot.png",
    "diamants": "assets/minecraft/textures/items/diamond.png",
    "emeraudes": "assets/minecraft/textures/items/emerald.png",
}

STRUCTURE_UHC = {
    "ITEMS": ["epees", "outils", "pommes_or", "pommes", "sceaux", "arcs", "fishing_rod", "bobber"],
    "LINGOTS": _LINGOTS_CATS,
    "BLOCS": ["ores", "stones", "leaves", "planks"],
    "PARTICULES": ["particules"],
    "GUI": ["coeurs", "hotbar", "viseur"],
    "ARMURES": ["uhc_armures"],
    "AVANCÉ": ["overlays", "skys"],
}

UHC_MULTI_DEST = {
    "outils": "assets/minecraft/textures/items",
    "sceaux": "assets/minecraft/textures/items",
    "arcs": "assets/minecraft/textures/items",
    "fishing_rod": "assets/minecraft/textures/items",
    "ores": "assets/minecraft/textures/blocks",
    "stones": "assets/minecraft/textures/blocks",
    "leaves": "assets/minecraft/textures/blocks",
    "planks": "assets/minecraft/textures/blocks",
    "uhc_armures": "assets/minecraft/textures/models/armor",
}

UHC_SINGLE_MAPPING = {
    "pommes_or": "assets/minecraft/textures/items/apple_golden.png",
    "pommes": "assets/minecraft/textures/items/apple.png",
    **_LINGOTS_SINGLE_MAPPING,
}

BEDWARS_MULTI_TEXTURE_CATS = {"laine", "armures_diamant", "armures_fer"}
BEDWARS_MULTI_TEXTURE_LIB_FOLDER = {
    "armures_diamant": "uhc_armures",
    "armures_fer": "uhc_armures",
}
BEDWARS_MULTI_TEXTURE_DISPLAY = {
    "laine": [
        "wool_colored_red.png", "wool_colored_blue.png",
        "wool_colored_yellow.png", "wool_colored_green.png",
        "wool_colored_white.png", "wool_colored_black.png",
        "wool_colored_orange.png", "wool_colored_purple.png",
        "wool_colored_cyan.png", "wool_colored_magenta.png",
        "wool_colored_light_blue.png", "wool_colored_lime.png",
        "wool_colored_gray.png", "wool_colored_silver.png",
        "wool_colored_pink.png", "wool_colored_brown.png",
    ],
    "armures_diamant": ["diamond_layer_1.png", "diamond_layer_2.png"],
    "armures_fer": ["iron_layer_1.png", "iron_layer_2.png"],
}

STRUCTURE_BEDWARS = {
    "ITEMS": ["epees", "outils", "pommes_or", "cisailles"],
    "LINGOTS": _LINGOTS_CATS,
    "BLOCS": ["laine", "endstone", "planks", "tnt"],
    "PARTICULES": ["particules"],
    "GUI": ["coeurs", "hotbar", "viseur"],
    "ARMURES": ["armures_diamant", "armures_fer", "armures_cuir"],
    "AVANCÉ": ["overlays", "skys"],
}

STRUCTURE_ALL = {
    "ÉPÉES": ["epees"],
    "ITEMS": ["pommes_or", "pommes", "outils", "sceaux", "arcs", "fishing_rod", "cisailles", "bobber"],
    "LINGOTS": _LINGOTS_CATS,
    "BLOCS": ["laine", "obsidian", "sandstone", "briques", "tnt", "endstone", "ores", "stones", "leaves", "planks"],
    "PARTICULES": ["particules"],
    "GUI": ["coeurs", "hotbar", "viseur"],
    "ARMURES": ["armures_diamant", "armures_fer", "armures_cuir"],
    "AVANCÉ": ["overlays", "skys"],
}

BEDWARS_MULTI_DEST = {
    "laine": "assets/minecraft/textures/blocks",
    "planks": "assets/minecraft/textures/blocks",
}

BEDWARS_SINGLE_MAPPING = {
    "pommes_or": "assets/minecraft/textures/items/apple_golden.png",
    "cisailles": "assets/minecraft/textures/items/shears.png",
    **_LINGOTS_SINGLE_MAPPING,
    "endstone": "assets/minecraft/textures/blocks/end_stone.png",
}

BEDWARS_ARMOR_LAYER_FILTER = {
    "armures_diamant": lambda f: f.startswith("diamond_layer"),
    "armures_fer": lambda f: f.startswith("iron_layer"),
}

OVERLAY_MODE_FILTER = {
    'blue_overlay': ['tower', 'bedwars'],
    'minecon': ['rush'],
    'numero_protection': ['bedwars'],
}

ALLOWED_PACK_TAGS = {'rush', 'bedwars', 'tower', 'uhc', 'all'}
_SKIP_FILENAMES = {'thumbs.db', '.ds_store', 'desktop.ini', '__macosx'}

# ─── HELPER FUNCTIONS ─────────────────────────────────────────────────────────
def numerical_sort(file_list):
    def get_prefix(filename):
        match = re.search(r'(\d+)', filename)
        return int(match.group(1)) if match else 999
    return sorted(file_list, key=get_prefix)

def sort_by_display_order(images, cat):
    order = MULTI_TEXTURE_DISPLAY.get(cat) or BEDWARS_MULTI_TEXTURE_DISPLAY.get(cat, [])
    if not order:
        return sorted(images)
    result, seen = [], set()
    for wanted in order:
        for img in images:
            if img.lower() == wanted.lower() and img not in seen:
                result.append(img)
                seen.add(img)
                break
    return result

def secure_filename_with_spaces(filename):
    if not filename:
        return "CustomPack"
    filename = filename.replace('/', '_').replace('\\', '_')
    filename = os.path.basename(filename)
    filename = re.sub(r'[^\w.\- \(\)\[\]\!]', '_', filename)
    filename = filename.strip('. ')
    return filename or "CustomPack"

def _safe_extractall(zf, dest):
    for member in zf.infolist():
        name_lower = member.filename.lower()
        parts = name_lower.replace('\\', '/').split('/')
        if any(p in _SKIP_FILENAMES for p in parts):
            continue
        zf.extract(member, dest)

_EPEE_CLR_CACHE = None
_CAT_CACHE = {}

def _lib_mtime():
    try:
        return os.path.getmtime(LIB_PATH)
    except OSError:
        return 0

def _load_epee_colors():
    path = os.path.join(LIB_PATH, 'epees', 'colors.json')
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return {}

def _get_epee_colors():
    global _EPEE_CLR_CACHE
    if _EPEE_CLR_CACHE is None:
        _EPEE_CLR_CACHE = _load_epee_colors()
    return _EPEE_CLR_CACHE

def _get_categories(structure, game_mode):
    mtime = _lib_mtime()
    cached = _CAT_CACHE.get(game_mode)
    if cached and cached[0] == mtime:
        return cached[1]
    data = build_categories(structure, game_mode)
    _CAT_CACHE[game_mode] = (mtime, data)
    return data

def build_categories(structure, game_mode='none'):
    categories_data = {key: {} for key in structure.keys()}
    for main_cat, sub_list in structure.items():
        for sub in sub_list:
            if sub == "overlays":
                path_in_lib = os.path.join(LIB_PATH, "avancé")
                overlay_data = []
                if os.path.exists(path_in_lib):
                    dirs = [d for d in os.listdir(path_in_lib) if os.path.isdir(os.path.join(path_in_lib, d))]
                    for d in numerical_sort(dirs):
                        allowed_modes = OVERLAY_MODE_FILTER.get(d)
                        if allowed_modes is not None and game_mode != 'all' and game_mode not in allowed_modes:
                            continue
                        overlay_dir = os.path.join(path_in_lib, d)
                        mp4_files = [f for f in os.listdir(overlay_dir) if f.endswith('.webm')]
                        video_name = mp4_files[0] if mp4_files else None
                        overlay_data.append({'name': d, 'has_video': video_name is not None, 'video': video_name})
                categories_data[main_cat][sub] = {"files": overlay_data, "path": "avancé"}
                continue

            if sub == "skys":
                path_in_lib = os.path.join(LIB_PATH, "skys")
                sky_data = []
                if os.path.exists(path_in_lib):
                    dirs = [d for d in os.listdir(path_in_lib) if os.path.isdir(os.path.join(path_in_lib, d))]
                    for d in numerical_sort(dirs):
                        sky_dir = os.path.join(path_in_lib, d)
                        mp4_files = [f for f in os.listdir(sky_dir) if f.endswith('.webm')]
                        video_name = mp4_files[0] if mp4_files else None
                        sky_data.append({'name': d, 'has_video': video_name is not None, 'video': video_name})
                categories_data[main_cat][sub] = {"files": sky_data, "path": "skys"}
                continue

            if sub in MULTI_TEXTURE_CATS:
                lib_folder = MULTI_TEXTURE_LIB_FOLDER.get(sub, sub)
                path_in_lib = os.path.join(LIB_PATH, lib_folder)
                packs = []
                if os.path.exists(path_in_lib):
                    subdirs = [d for d in os.listdir(path_in_lib) if os.path.isdir(os.path.join(path_in_lib, d))]
                    for d in numerical_sort(subdirs):
                        folder_path = os.path.join(path_in_lib, d)
                        images = [f for f in os.listdir(folder_path) if f.endswith('.png')]
                        packs.append({"folder": d, "images": sort_by_display_order(images, sub)})
                categories_data[main_cat][sub] = {"files": packs, "path": lib_folder, "multi": True}
                continue

            if sub in BEDWARS_MULTI_TEXTURE_CATS:
                lib_folder = BEDWARS_MULTI_TEXTURE_LIB_FOLDER.get(sub, sub)
                path_in_lib = os.path.join(LIB_PATH, lib_folder)
                packs = []
                if os.path.exists(path_in_lib):
                    subdirs = [d for d in os.listdir(path_in_lib) if os.path.isdir(os.path.join(path_in_lib, d))]
                    for d in numerical_sort(subdirs):
                        folder_path = os.path.join(path_in_lib, d)
                        images = [f for f in os.listdir(folder_path) if f.endswith('.png')]
                        packs.append({"folder": d, "images": sort_by_display_order(images, sub)})
                categories_data[main_cat][sub] = {"files": packs, "path": lib_folder, "multi": True}
                continue

            if sub == "armures_cuir":
                path_in_lib = os.path.join(LIB_PATH, "armures")
                files = [f for f in os.listdir(path_in_lib)] if os.path.exists(path_in_lib) else []
                categories_data[main_cat][sub] = {"files": numerical_sort(files), "path": "armures"}
                continue

            BEDWARS_FLAT_FILE_CATS = {
                "pommes_or", "cisailles", "lingots_fer", "lingots_or", "diamants", "emeraudes", "endstone"
            }
            if sub in BEDWARS_FLAT_FILE_CATS:
                path_in_lib = os.path.join(LIB_PATH, sub)
                files = [f for f in os.listdir(path_in_lib) if f.endswith('.png')] if os.path.exists(path_in_lib) else []
                categories_data[main_cat][sub] = {"files": numerical_sort(files), "path": sub}
                continue

            if sub in ["obsidian", "sandstone", "briques"]:
                path_in_lib = os.path.join(LIB_PATH, "blocs", sub)
                rel_path = f"blocs/{sub}"
            elif sub == "tnt":
                path_in_lib = os.path.join(LIB_PATH, "tnt")
                rel_path = "tnt"
            else:
                path_in_lib = os.path.join(LIB_PATH, sub)
                rel_path = sub

            if os.path.exists(path_in_lib):
                if sub == "armures":
                    files = [f for f in os.listdir(path_in_lib)]
                    categories_data[main_cat][sub] = {"files": numerical_sort(files), "path": rel_path}
                elif sub in ['coeurs', 'particules', 'viseur']:
                    preview_p = os.path.join(path_in_lib, 'preview')
                    files = os.listdir(preview_p) if os.path.exists(preview_p) else []
                    categories_data[main_cat][sub] = {"files": numerical_sort(files), "path": f"{sub}/preview"}
                elif sub == 'bobber':
                    files = [f for f in os.listdir(path_in_lib) if f.endswith('.png')]
                    categories_data[main_cat][sub] = {"files": numerical_sort(files), "path": "bobber"}
                else:
                    files = [f for f in os.listdir(path_in_lib) if f.endswith('.png')]
                    categories_data[main_cat][sub] = {"files": numerical_sort(files), "path": rel_path}
            else:
                categories_data[main_cat][sub] = {"files": [], "path": rel_path}
    return categories_data

def _read_pack_meta(pack_path):
    mcmeta_path = os.path.join(pack_path, 'pack.mcmeta')
    name = os.path.basename(pack_path)
    description = ''
    if os.path.isfile(mcmeta_path):
        try:
            with open(mcmeta_path, 'r', encoding='utf-8', errors='ignore') as f:
                data = json.load(f)
                description = data.get('pack', {}).get('description', '')
        except Exception: pass
    return name, description

def _read_zip_pack_meta(zip_path):
    import zipfile
    name = os.path.splitext(os.path.basename(zip_path))[0]
    description = ''
    try:
        with zipfile.ZipFile(zip_path, 'r') as zf:
            for n in zf.namelist():
                if os.path.basename(n) == 'pack.mcmeta':
                    data = json.loads(zf.read(n).decode('utf-8', errors='ignore'))
                    description = data.get('pack', {}).get('description', '')
                    break
    except Exception: pass
    return name, description

def _read_pack_tags(pack_path):
    json_path = os.path.join(pack_path, 'packmaker.json')
    if os.path.isfile(json_path):
        try:
            with open(json_path, 'r', encoding='utf-8') as f:
                return json.load(f).get('tags', [])
        except Exception: pass
    return []

def _read_zip_pack_tags(zip_path):
    import zipfile
    try:
        with zipfile.ZipFile(zip_path, 'r') as zf:
            for n in zf.namelist():
                if os.path.basename(n) == 'packmaker.json':
                    return json.loads(zf.read(n).decode('utf-8')).get('tags', [])
    except Exception: pass
    return []

# ─── ROUTES ───────────────────────────────────────────────────────────────────

@app.route('/')
def home():
    return render_template('home.html')

@app.route('/maker')
def maker_redirect():
    return redirect('/')

@app.route('/rush')
def maker():
    base_pack = os.path.basename(request.args.get('base', ''))
    return render_template('index.html', structure=_get_categories(STRUCTURE, 'rush'), game_mode='rush', base_pack=base_pack, epee_colors=_get_epee_colors())

@app.route('/bedwars')
def maker_bedwars():
    base_pack = os.path.basename(request.args.get('base', ''))
    return render_template('index.html', structure=_get_categories(STRUCTURE_BEDWARS, 'bedwars'), game_mode='bedwars', base_pack=base_pack, epee_colors=_get_epee_colors())

@app.route('/tower')
def maker_tower():
    base_pack = os.path.basename(request.args.get('base', ''))
    return render_template('index.html', structure=_get_categories(STRUCTURE_TOWER, 'tower'), game_mode='tower', base_pack=base_pack, epee_colors=_get_epee_colors())

@app.route('/uhc')
def maker_uhc():
    base_pack = os.path.basename(request.args.get('base', ''))
    return render_template('index.html', structure=_get_categories(STRUCTURE_UHC, 'uhc'), game_mode='uhc', base_pack=base_pack, epee_colors=_get_epee_colors())

@app.route('/all')
def maker_all():
    base_pack = os.path.basename(request.args.get('base', ''))
    return render_template('index.html', structure=_get_categories(STRUCTURE_ALL, 'all'), game_mode='all', base_pack=base_pack, epee_colors=_get_epee_colors())



@app.route('/library_download/<path:pack_slug>')
def library_download(pack_slug):
    pack_slug = os.path.basename(pack_slug)
    entry_path = os.path.join(LIBRARY_PACKS_DIR, pack_slug)
    if os.path.isfile(entry_path) and pack_slug.endswith('.zip'):
        return send_file(entry_path, as_attachment=True, download_name=pack_slug)
    elif os.path.isdir(entry_path):
        import io, zipfile
        memory_file = io.BytesIO()
        with zipfile.ZipFile(memory_file, 'w', zipfile.ZIP_DEFLATED) as zf:
            for root, _, files in os.walk(entry_path):
                for file in files:
                    file_path = os.path.join(root, file)
                    arcname = os.path.relpath(file_path, entry_path)
                    zf.write(file_path, arcname)
        memory_file.seek(0)
        return send_file(memory_file, download_name=f"{pack_slug}.zip", as_attachment=True)
    return "Pack introuvable", 404

@app.route('/library_icon/<path:pack_slug>')
def library_icon(pack_slug):
    pack_slug = os.path.basename(pack_slug)
    entry_path = os.path.join(LIBRARY_PACKS_DIR, pack_slug)
    for f in ['preview.png', 'preview.jpg', 'pack.png']:
        icon_path = os.path.join(entry_path, f)
        if os.path.isfile(icon_path):
            return send_file(icon_path)
    return send_file(os.path.join(STATIC_DIR, 'site', 'favicon.png'))

@app.route('/library_screenshot/<path:pack_slug>')
def library_screenshot(pack_slug):
    pack_slug = os.path.basename(pack_slug)
    entry_path = os.path.join(LIBRARY_PACKS_DIR, pack_slug)
    for f in ['screenshot.png', 'screenshot.jpg']:
        screen_path = os.path.join(entry_path, f)
        if os.path.isfile(screen_path):
            return send_file(screen_path)
    return '', 404

@app.route('/skins/<filename>')
def serve_skin(filename):
    return send_from_directory(SKINS_DIR, filename)

@app.route('/api/backgrounds')
def api_backgrounds():
    bg_dir = os.path.join(STATIC_DIR, 'background')
    if not os.path.isdir(bg_dir):
        return jsonify([])
    results = [{'file': 'background.webp', 'label': 'Default'}]
    for f in sorted(os.listdir(bg_dir)):
        name, ext = os.path.splitext(f)
        if ext.lower() == '.webp' and f != 'background.webp':
            results.append({'file': f, 'label': name})
    return jsonify(results)

@app.route('/api/base-packs')
def api_base_packs():
    if not os.path.isdir(LIBRARY_PACKS_DIR):
        return jsonify([])
    packs = []
    for d in sorted(os.listdir(LIBRARY_PACKS_DIR)):
        path = os.path.join(LIBRARY_PACKS_DIR, d)
        if not os.path.isdir(path):
            continue
        has_icon = any(os.path.isfile(os.path.join(path, f)) for f in ['preview.png', 'preview.jpg', 'pack.png'])
        has_screenshot = os.path.isfile(os.path.join(path, 'screenshot.png'))
        packs.append({'slug': d, 'has_icon': has_icon, 'has_screenshot': has_screenshot})
    return jsonify(packs)

@app.route('/api/upload-pack', methods=['POST'])
def api_upload_pack():
    pack_file = request.files.get('pack_zip')
    if not pack_file or not pack_file.filename:
        return jsonify({'error': 'Aucun fichier reçu.'}), 400
    if not pack_file.filename.lower().endswith('.zip'):
        return jsonify({'error': 'Seuls les fichiers .zip sont acceptés.'}), 400

    upload_uuid = uuid.uuid4().hex
    upload_dir = os.path.join(UPLOADS_TEMP_DIR, upload_uuid)
    os.makedirs(upload_dir, exist_ok=True)
    zip_path = os.path.join(upload_dir, 'pack.zip')
    pack_file.save(zip_path)

    extract_dir = os.path.join(upload_dir, 'extracted')
    os.makedirs(extract_dir, exist_ok=True)

    import zipfile
    try:
        with zipfile.ZipFile(zip_path, 'r') as zf:
            _safe_extractall(zf, extract_dir)
            has_icon = False
            icon_candidates = [n for n in zf.namelist() if os.path.basename(n) == 'pack.png']
            if icon_candidates:
                with open(os.path.join(upload_dir, 'icon.png'), 'wb') as f:
                    f.write(zf.read(icon_candidates[0]))
                has_icon = True
    except Exception as e:
        shutil.rmtree(upload_dir, ignore_errors=True)
        return jsonify({'error': f"ZIP invalide : {str(e)}"}), 400

    _, description = _read_zip_pack_meta(zip_path)
    name = os.path.splitext(pack_file.filename)[0] or 'Pack importé'
    return jsonify({'uuid': upload_uuid, 'name': name, 'description': description, 'has_icon': has_icon})

@app.route('/api/upload-icon/<upload_uuid>')
def api_upload_icon(upload_uuid):
    if not re.match(r'^[0-9a-f]{32}$', upload_uuid):
        return '', 404
    icon_path = os.path.join(UPLOADS_TEMP_DIR, upload_uuid, 'icon.png')
    if not os.path.isfile(icon_path):
        return '', 404
    return send_file(icon_path, mimetype='image/png')

# ─── PACK GENERATION ROUTE ────────────────────────────────────────────────────
@app.route('/generer', methods=['POST'])
def generer_pack():
    try:
        selection = json.loads(request.form.get('selection', '{}'))
        custom_colors = json.loads(request.form.get('customColors', '{}'))
        color_warnings = []

        pack_name_raw = request.form.get('pack_name', 'CustomPack')
        pack_name = secure_filename_with_spaces(pack_name_raw) or "CustomPack"

        pack_desc = request.form.get('pack_desc', 'Pack custom') + " | PackMaker Desktop"
        pack_mode = request.form.get('pack_mode', 'none')
        pack_version = request.form.get('pack_version', '1.8')

        BUILD_DIR = os.path.join(BUILD_TEMP_DIR, uuid.uuid4().hex)
        os.makedirs(BUILD_DIR, exist_ok=True)

        # 1. Base pack copy
        if os.path.exists(BASE_PACK_PATH):
            shutil.copytree(BASE_PACK_PATH, BUILD_DIR, dirs_exist_ok=True)

        base_pack_raw = request.form.get('base_pack', '').strip()
        base_pack_slug = None

        if base_pack_raw.startswith('upload:'):
            upload_uuid = base_pack_raw[7:]
            if re.match(r'^[0-9a-f]{32}$', upload_uuid):
                upload_zip = os.path.join(UPLOADS_TEMP_DIR, upload_uuid, 'pack.zip')
                if os.path.isfile(upload_zip):
                    import zipfile
                    with zipfile.ZipFile(upload_zip, 'r') as zf:
                        _safe_extractall(zf, BUILD_DIR)
        elif base_pack_raw:
            base_pack_slug = os.path.basename(base_pack_raw)
            base_pack_path = os.path.join(LIBRARY_PACKS_DIR, base_pack_slug)
            if os.path.isdir(base_pack_path):
                shutil.copytree(base_pack_path, BUILD_DIR, dirs_exist_ok=True)
            elif base_pack_path.endswith('.zip') and os.path.isfile(base_pack_path):
                import zipfile
                with zipfile.ZipFile(base_pack_path, 'r') as zf:
                    _safe_extractall(zf, BUILD_DIR)

        INVENTORY_MODES = {'tower', 'bedwars', 'uhc'}
        if pack_mode in INVENTORY_MODES:
            inv2_src = os.path.join(BASE_PACK_PATH, 'assets', 'minecraft', 'textures', 'gui', 'container', 'inventory2.png')
            inv_dest = os.path.join(BUILD_DIR, 'assets', 'minecraft', 'textures', 'gui', 'container', 'inventory.png')
            if os.path.isfile(inv2_src):
                shutil.copy2(inv2_src, inv_dest)

        if pack_mode == 'rush' and os.path.exists(BASE_PACK_PATH):
            import glob
            rush_patterns = [
                "assets/minecraft/textures/items/iron_ingot.png",
                "assets/minecraft/textures/items/gold_ingot.png",
                "assets/minecraft/textures/items/brick.png",
                "assets/minecraft/textures/items/diamond.png",
                "assets/minecraft/textures/items/bed.png",
                "assets/minecraft/textures/blocks/bed_*.png",
                "assets/minecraft/textures/blocks/tnt_*.png",
                "assets/minecraft/textures/blocks/sea_lantern.png*",
                "assets/minecraft/textures/items/compass*.png*"
            ]
            for pattern in rush_patterns:
                for filepath in glob.glob(os.path.join(BASE_PACK_PATH, pattern.replace('/', os.sep))):
                    rel_path = os.path.relpath(filepath, BASE_PACK_PATH)
                    dest_path = os.path.join(BUILD_DIR, rel_path)
                    os.makedirs(os.path.dirname(dest_path), exist_ok=True)
                    shutil.copy2(filepath, dest_path)

        # 2. Apply user selections
        for cat_id, filename in selection.items():
            if not filename or cat_id == "overlays":
                continue
            filename = os.path.basename(filename)
            prefix = filename.split('_')[0]

            if cat_id in BEDWARS_ARMOR_LAYER_FILTER:
                lib_folder = BEDWARS_MULTI_TEXTURE_LIB_FOLDER.get(cat_id, cat_id)
                src_dir = os.path.join(LIB_PATH, lib_folder, filename)
                dest_dir = os.path.join(BUILD_DIR, "assets/minecraft/textures/models/armor")
                os.makedirs(dest_dir, exist_ok=True)
                layer_filter = BEDWARS_ARMOR_LAYER_FILTER[cat_id]
                if os.path.exists(src_dir):
                    for f in os.listdir(src_dir):
                        if f.endswith('.png') and layer_filter(f):
                            dest_f = os.path.join(dest_dir, f)
                            if cat_id in ('armures_cuir', 'armures_fer', 'armures_diamant'):
                                copy_and_color(os.path.join(src_dir, f), dest_f, cat_id, custom_colors, color_warnings)
                            else:
                                shutil.copy2(os.path.join(src_dir, f), dest_f)
                continue

            if cat_id in BEDWARS_MULTI_DEST:
                lib_folder = BEDWARS_MULTI_TEXTURE_LIB_FOLDER.get(cat_id, cat_id)
                src_dir = os.path.join(LIB_PATH, lib_folder, filename)
                dest_dir = os.path.join(BUILD_DIR, BEDWARS_MULTI_DEST[cat_id])
                os.makedirs(dest_dir, exist_ok=True)
                if os.path.exists(src_dir):
                    for f in os.listdir(src_dir):
                        if f.endswith('.png'):
                            shutil.copy2(os.path.join(src_dir, f), os.path.join(dest_dir, f))
                continue

            if cat_id in BEDWARS_SINGLE_MAPPING:
                src = os.path.join(LIB_PATH, cat_id, filename)
                dest = os.path.join(BUILD_DIR, BEDWARS_SINGLE_MAPPING[cat_id])
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                if os.path.exists(src):
                    copy_and_color(src, dest, cat_id, custom_colors, color_warnings)
                continue

            if cat_id in UHC_MULTI_DEST:
                lib_folder = MULTI_TEXTURE_LIB_FOLDER.get(cat_id, cat_id)
                src_dir = os.path.join(LIB_PATH, lib_folder, filename)
                dest_dir = os.path.join(BUILD_DIR, UHC_MULTI_DEST[cat_id])
                os.makedirs(dest_dir, exist_ok=True)
                if os.path.exists(src_dir):
                    for f in os.listdir(src_dir):
                        if f.endswith('.png'):
                            src_f = os.path.join(src_dir, f)
                            dest_f = os.path.join(dest_dir, f)
                            if cat_id == 'uhc_armures':
                                if f.startswith('iron_layer'):
                                    copy_and_color(src_f, dest_f, 'uhc_armures_fer', custom_colors, color_warnings)
                                elif f.startswith('diamond_layer'):
                                    copy_and_color(src_f, dest_f, 'uhc_armures_diamant', custom_colors, color_warnings)
                                else:
                                    shutil.copy2(src_f, dest_f)
                            else:
                                shutil.copy2(src_f, dest_f)
                continue

            if cat_id in UHC_SINGLE_MAPPING:
                lib_sub = "pommes_or" if cat_id == "pommes_or" else cat_id
                src = os.path.join(LIB_PATH, lib_sub, filename)
                dest = os.path.join(BUILD_DIR, UHC_SINGLE_MAPPING[cat_id])
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                if os.path.exists(src):
                    copy_and_color(src, dest, cat_id, custom_colors, color_warnings)
                continue

            if cat_id == "briques":
                src = os.path.join(LIB_PATH, "blocs", "briques", filename)
                dest = os.path.join(BUILD_DIR, MAPPING["briques"])
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                if os.path.exists(src):
                    copy_and_color(src, dest, cat_id, custom_colors, color_warnings)

            elif cat_id == "tnt":
                src_f = os.path.join(LIB_PATH, "tnt")
                dest_f = os.path.join(BUILD_DIR, "assets/minecraft/textures/blocks")
                os.makedirs(dest_f, exist_ok=True)
                for f in os.listdir(src_f):
                    if f.startswith(f"{prefix}_"):
                        dest_name = f.replace(f"{prefix}_", "")
                        copy_and_color(os.path.join(src_f, f), os.path.join(dest_f, dest_name), cat_id, custom_colors, color_warnings)

            elif cat_id in ["sandstone", "armures", "armures_cuir"]:
                if cat_id == "sandstone":
                    src_f = os.path.join(LIB_PATH, "blocs", "sandstone")
                    dest_f = os.path.join(BUILD_DIR, "assets/minecraft/textures/blocks")
                else:
                    src_f = os.path.join(LIB_PATH, "armures")
                    dest_f = os.path.join(BUILD_DIR, "assets/minecraft/textures/models/armor")
                os.makedirs(dest_f, exist_ok=True)
                for f in os.listdir(src_f):
                    if f.startswith(f"{prefix}_"):
                        if cat_id == "armures_cuir" and "leather" not in f:
                            continue
                        copy_and_color(os.path.join(src_f, f), os.path.join(dest_f, f.replace(f"{prefix}_", "")), cat_id, custom_colors, color_warnings)

            elif cat_id == "epees":
                src = os.path.join(LIB_PATH, "epees", filename)
                if os.path.exists(src):
                    for variant_path in SWORD_VARIANTS:
                        dest = os.path.join(BUILD_DIR, variant_path)
                        os.makedirs(os.path.dirname(dest), exist_ok=True)
                        copy_and_color(src, dest, cat_id, custom_colors, color_warnings)

            elif cat_id == "epees_fer":
                src = os.path.join(LIB_PATH, "epees", filename)
                if os.path.exists(src):
                    dest = os.path.join(BUILD_DIR, "assets/minecraft/textures/items/iron_sword.png")
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    copy_and_color(src, dest, cat_id, custom_colors, color_warnings)

            elif cat_id == "epees_diamant":
                src = os.path.join(LIB_PATH, "epees", filename)
                if os.path.exists(src):
                    dest = os.path.join(BUILD_DIR, "assets/minecraft/textures/items/diamond_sword.png")
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    copy_and_color(src, dest, cat_id, custom_colors, color_warnings)

            elif cat_id == "epees_bois":
                src = os.path.join(LIB_PATH, "epees", filename)
                if os.path.exists(src):
                    dest = os.path.join(BUILD_DIR, "assets/minecraft/textures/items/wood_sword.png")
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    copy_and_color(src, dest, cat_id, custom_colors, color_warnings)

            elif cat_id == "epees_pierre":
                src = os.path.join(LIB_PATH, "epees", filename)
                if os.path.exists(src):
                    dest = os.path.join(BUILD_DIR, "assets/minecraft/textures/items/stone_sword.png")
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    copy_and_color(src, dest, cat_id, custom_colors, color_warnings)

            elif cat_id == "coeurs":
                dest = os.path.join(BUILD_DIR, MAPPING["coeurs"])
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                src = os.path.join(LIB_PATH, "coeurs", filename)
                if os.path.exists(src):
                    copy_and_color(src, dest, cat_id, custom_colors, color_warnings)

            elif cat_id == "particules":
                dest = os.path.join(BUILD_DIR, MAPPING["particules"])
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                src = os.path.join(LIB_PATH, "particules", filename)
                if os.path.exists(src):
                    copy_and_color(src, dest, cat_id, custom_colors, color_warnings)
                else:
                    src_prev = os.path.join(LIB_PATH, "particules", "preview", filename)
                    if os.path.exists(src_prev):
                        shutil.copy(src_prev, dest)

            elif cat_id != "viseur" and cat_id in MAPPING:
                dest = os.path.join(BUILD_DIR, MAPPING[cat_id])
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                src = os.path.join(LIB_PATH, "blocs", cat_id, filename) if cat_id == "obsidian" else os.path.join(LIB_PATH, cat_id, filename)
                if os.path.exists(src):
                    copy_and_color(src, dest, cat_id, custom_colors, color_warnings)

        # 3. Viseur composite
        if "viseur" in selection and selection["viseur"]:
            filename = selection["viseur"]
            dest = os.path.join(BUILD_DIR, MAPPING["viseur"])
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            src = os.path.join(LIB_PATH, "viseur", "preview", filename)
            if os.path.exists(src):
                if not os.path.exists(dest):
                    base_template = os.path.join(BASE_PACK_PATH, MAPPING["viseur"])
                    if os.path.exists(base_template):
                        shutil.copy(base_template, dest)
                    else:
                        Image.new("RGBA", (256, 256), (0,0,0,0)).save(dest)
                try:
                    with Image.open(dest) as base_img:
                        base_img = base_img.convert("RGBA")
                        with Image.open(src) as v_img:
                            v_img = v_img.convert("RGBA")
                            v_scale = v_img.width / 16.0
                            base_scale = base_img.width / 256.0
                            target_scale = max(base_scale, v_scale)
                            target_base_size = int(256 * target_scale)
                            slot_size = int(16 * target_scale)

                            if base_img.width != target_base_size:
                                base_img = base_img.resize((target_base_size, target_base_size), Image.NEAREST)
                            if v_img.size != (slot_size, slot_size):
                                v_img = v_img.resize((slot_size, slot_size), Image.NEAREST)

                            v_data = custom_colors.get('viseur')
                            if v_data:
                                v_hex = v_data.get('color', '#ffffff') if isinstance(v_data, dict) else v_data
                                v_int = v_data.get('intensity', 100) if isinstance(v_data, dict) else 100
                                v_img = colorize_texture(v_img, v_hex, v_int)

                            base_img.paste((0, 0, 0, 0), (0, 0, slot_size, slot_size))
                            base_img.paste(v_img, (0, 0), v_img)
                            base_img.save(dest)
                except Exception as e:
                    print(f"Erreur viseur composite: {e}")

        # 4. Bobber composite
        if "bobber" in selection and selection["bobber"]:
            filename = os.path.basename(selection["bobber"])
            particles_dest = os.path.join(BUILD_DIR, "assets/minecraft/textures/particle/particles.png")
            os.makedirs(os.path.dirname(particles_dest), exist_ok=True)
            src = os.path.join(LIB_PATH, "bobber", filename)
            if os.path.exists(src):
                if not os.path.exists(particles_dest):
                    base_template = os.path.join(BASE_PACK_PATH, "assets/minecraft/textures/particle/particles.png")
                    if os.path.exists(base_template):
                        shutil.copy(base_template, particles_dest)
                    else:
                        Image.new("RGBA", (128, 128), (0, 0, 0, 0)).save(particles_dest)
                try:
                    with Image.open(particles_dest) as base_img:
                        base_img = base_img.convert("RGBA")
                        with Image.open(src) as b_img:
                            b_img = b_img.convert("RGBA")
                            b_scale = b_img.width / 8.0
                            particles_scale = base_img.width / 128.0
                            target_scale = max(particles_scale, b_scale)
                            target_size = int(128 * target_scale)
                            slot_size = int(8 * target_scale)

                            if base_img.width != target_size:
                                base_img = base_img.resize((target_size, target_size), Image.NEAREST)
                            if b_img.size != (slot_size, slot_size):
                                b_img = b_img.resize((slot_size, slot_size), Image.NEAREST)

                            bob_x = int(8 * target_scale)
                            bob_y = int(16 * target_scale)
                            base_img.paste((0, 0, 0, 0), (bob_x, bob_y, bob_x + slot_size, bob_y + slot_size))
                            base_img.paste(b_img, (bob_x, bob_y), b_img)
                            base_img.save(particles_dest)
                except Exception as e:
                    print(f"Erreur bobber composite: {e}")

        # 5. Overlays
        selected_overlays = selection.get('overlays', [])
        for overlay_folder in selected_overlays:
            overlay_folder = os.path.basename(overlay_folder)
            overlay_src = os.path.join(LIB_PATH, "avancé", overlay_folder)
            if not os.path.exists(overlay_src):
                continue
            assets_sub = os.path.join(overlay_src, 'assets')
            if os.path.isdir(assets_sub):
                for root, _, files in os.walk(assets_sub):
                    rel_path = os.path.relpath(root, overlay_src)
                    dest_path = os.path.join(BUILD_DIR, rel_path)
                    os.makedirs(dest_path, exist_ok=True)
                    for file in files:
                        if not file.endswith(('.webm', '.mp4', '.mov')):
                            shutil.copy2(os.path.join(root, file), os.path.join(dest_path, file))
            else:
                for root, _, files in os.walk(overlay_src):
                    rel_path = os.path.relpath(root, overlay_src)
                    top_folder = rel_path.split(os.sep)[0] if rel_path != '.' else ''
                    if top_folder == 'mcpatcher':
                        dest_path = os.path.join(BUILD_DIR, "assets", "minecraft", rel_path)
                    else:
                        dest_path = os.path.join(BUILD_DIR, "assets", "minecraft", "textures", rel_path)
                    os.makedirs(dest_path, exist_ok=True)
                    for file in files:
                        if not file.endswith(('.webm', '.mp4', '.mov')):
                            shutil.copy2(os.path.join(root, file), os.path.join(dest_path, file))

        # 6. Sky
        selected_sky = selection.get('sky', '')
        if selected_sky:
            selected_sky = os.path.basename(selected_sky)
            sky_src = os.path.join(LIB_PATH, "skys", selected_sky, "sky")
            if os.path.exists(sky_src):
                dest_base = os.path.join(BUILD_DIR, "assets", "minecraft", "mcpatcher", "sky")
                for root, _, files in os.walk(sky_src):
                    rel_path = os.path.relpath(root, sky_src)
                    dest_path = os.path.join(dest_base, rel_path)
                    os.makedirs(dest_path, exist_ok=True)
                    for file in files:
                        if not file.endswith(('.webm', '.mp4', '.mov')):
                            shutil.copy2(os.path.join(root, file), os.path.join(dest_path, file))

        # 7. Break animation
        break_folder = selection.get('break')
        if break_folder:
            break_folder = os.path.basename(str(break_folder))
            src_dir = os.path.join(LIB_PATH, 'break', break_folder)
            dest_dir = os.path.join(BUILD_DIR, 'assets', 'minecraft', 'textures', 'blocks')
            os.makedirs(dest_dir, exist_ok=True)
            if os.path.exists(src_dir):
                for f in os.listdir(src_dir):
                    if f.endswith('.png'):
                        shutil.copy2(os.path.join(src_dir, f), os.path.join(dest_dir, f))

        # 8. Write metadata
        pack_format = 2 if pack_version == '1.9' else 1
        with open(os.path.join(BUILD_DIR, "pack.mcmeta"), "w", encoding="utf-8") as f:
            json.dump({"pack": {"pack_format": pack_format, "description": pack_desc}}, f, indent=4)

        raw_tags = request.form.get('pack_tags', '')
        user_tags = [t for t in raw_tags.split(',') if t in ALLOWED_PACK_TAGS]
        all_tags = list(dict.fromkeys(([pack_mode] if pack_mode and pack_mode != 'none' else []) + user_tags))
        if all_tags:
            with open(os.path.join(BUILD_DIR, "packmaker.json"), "w", encoding="utf-8") as f:
                json.dump({"tags": all_tags}, f)

        # 9. Pack icon
        pack_icon = request.files.get('pack_icon')
        if pack_icon and pack_icon.filename:
            try:
                with Image.open(pack_icon) as img:
                    img = img.convert("RGBA")
                    img.save(os.path.join(BUILD_DIR, "pack.png"), format="PNG")
            except Exception as e:
                print(f"Erreur icône pack: {e}")

        # 10. id_pack.txt
        pack_code = encode_pack_code(pack_mode, selection, custom_colors, base_pack_slug or None)
        if pack_code:
            with open(os.path.join(BUILD_DIR, 'id_pack.txt'), 'w', encoding='utf-8') as _f:
                _f.write(pack_code + '\n')

        # 11. Create ZIP
        zip_suffix = uuid.uuid4().hex[:8]
        zip_base_path = os.path.join(FINISH_DIR, f"{pack_name}_{zip_suffix}")
        zip_full_path = shutil.make_archive(zip_base_path, 'zip', BUILD_DIR)
        final_filename = os.path.basename(zip_full_path)

        # Clean build folder
        for _ in range(5):
            try:
                shutil.rmtree(BUILD_DIR, ignore_errors=True)
                break
            except Exception:
                time.sleep(0.3)

        return jsonify({
            "download_url": f"/download/{final_filename}",
            "filename": final_filename,
            "pack_name": pack_name,
            "color_warnings": color_warnings,
        })

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route('/download/<filename>')
def download(filename):
    filename = secure_filename_with_spaces(filename)
    if not filename.endswith('.zip'):
        return "Demande invalide: Seuls les .zip peuvent être téléchargés", 400
    target_file = os.path.join(FINISH_DIR, filename)
    if os.path.exists(target_file):
        clean_name = re.sub(r'_[0-9a-f]{8}(\.zip)$', r'\1', filename)
        resp = send_file(target_file, download_name=clean_name, as_attachment=True)
        resp.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
        return resp
    return "Fichier introuvable", 404

# ─── DESKTOP SPECIFIC API ENDPOINTS ───────────────────────────────────────────
@app.route('/desktop_integration.js')
def desktop_integration_script():
    script_path = os.path.join(ASSETS_DIR, 'desktop_integration.js')
    if not os.path.exists(script_path):
        script_path = os.path.join(CURRENT_DIR, 'desktop_integration.js')
    if os.path.exists(script_path):
        return send_file(script_path, mimetype='application/javascript')
    return "// Desktop integration loaded\n", 200, {'Content-Type': 'application/javascript'}

@app.route('/api/desktop/status')
def desktop_status():
    mc_dir = get_minecraft_resourcepacks_dir()
    return jsonify({
        'app': 'PackMaker Desktop',
        'version': '1.0.0',
        'is_electron': True,
        'minecraft_installed': mc_dir is not None,
        'minecraft_resourcepacks_dir': mc_dir or '',
    })

@app.route('/api/desktop/export-minecraft', methods=['POST'])
def export_to_minecraft():
    try:
        data = request.get_json(force=True, silent=True) or {}
        filename = data.get('filename') or ''
        # If download_url given (e.g. /download/CustomPack_abc123.zip)
        if '/download/' in filename:
            filename = filename.split('/download/')[1]
        filename = os.path.basename(filename)

        src_path = os.path.join(FINISH_DIR, filename)
        if not os.path.isfile(src_path):
            return jsonify({'success': False, 'error': f'Fichier source introuvable : {filename}'}), 404

        mc_dir = get_minecraft_resourcepacks_dir()
        if not mc_dir:
            return jsonify({'success': False, 'error': 'Dossier .minecraft/resourcepacks introuvable sur cette machine.'}), 400

        clean_name = re.sub(r'_[0-9a-f]{8}(\.zip)$', r'\1', filename)
        dest_path = os.path.join(mc_dir, clean_name)
        shutil.copy2(src_path, dest_path)

        return jsonify({
            'success': True,
            'message': f'Pack installé dans Minecraft !',
            'dest_path': dest_path,
            'clean_name': clean_name
        })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/desktop/open-minecraft-folder', methods=['POST', 'GET'])
def open_minecraft_folder():
    mc_dir = get_minecraft_resourcepacks_dir()
    if not mc_dir:
        return jsonify({'success': False, 'error': 'Dossier introuvable.'}), 404
    try:
        if sys.platform == 'win32':
            os.startfile(mc_dir)
        return jsonify({'success': True, 'path': mc_dir})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

# ─── MAIN RUNNER ──────────────────────────────────────────────────────────────
if __name__ == '__main__':
    parser = argparse.ArgumentParser(description="PackMaker Desktop Server")
    parser.add_argument('--port', type=int, default=5050, help="Port to run on")
    parser.add_argument('--host', type=str, default='127.0.0.1', help="Host interface")
    args = parser.parse_args()

    port = args.port
    host = args.host

    # Signal to Electron stdout that server is ready
    print(f"PACKMAKER_READY http://{host}:{port}")
    sys.stdout.flush()

    app.run(host=host, port=port, debug=False)
