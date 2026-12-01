#!/usr/bin/env python3
"""Build a standalone static copy of https://wouterboon.webflow.io.

- Fetches every page (cached in .cache/; pass --refresh to re-download).
- Downloads all Webflow CDN assets (images, video, fonts, lottie) into dist/assets/.
- Strips the Webflow runtime (jQuery, webflow.js, IX3) and replaces it with
  src/site.js (GSAP-based re-implementation of the interactions) + src/extra.css.
- Rewrites internal links to relative paths, so the site works on any static host
  and in any sub-folder.

Usage:  python3 build.py [--refresh]
Output: dist/
"""
import hashlib
import os
import re
import shutil
import sys
import urllib.parse
import urllib.request

from bs4 import BeautifulSoup, Comment

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, ".cache")
DIST = os.path.join(ROOT, "dist")
SRC = os.path.join(ROOT, "src")
VENDOR = os.path.join(ROOT, "vendor")
BASE = "https://wouterboon.webflow.io"
REFRESH = "--refresh" in sys.argv

# path on Webflow -> output folder in dist
PAGES = [
    "/",
    "/about",
    "/contact",
    "/works",
    "/works/armin-van-buuren-x-lego",
    "/works/christmas-vhs",
    "/works/grano",
    "/works/im-going-out",
    "/works/larger-than-life-built-for-the-feed",
    "/works/movi",
    "/works/technotrance",
    "/works/turning-amsterdam-dance-event-into-a-living-story",
]
# Links on the live site that point to pages that don't exist (or are template docs).
LINK_REMAP = {"/works/chromor": "/works"}
DROP_LINK_PREFIXES = ("/template/",)

# Contact form (Webflow's form backend no longer applies). Fill in ONE of these:
CONTACT_ACTION = ""  # e.g. "https://formspree.io/f/xxxxxxx" -> form posts there
CONTACT_MAILTO = ""  # e.g. "hello@example.com" -> form opens the visitor's mail app

CDN_RE = re.compile(r"https://(?:cdn\.prod\.website-files\.com|uploads-ssl\.webflow\.com)/[^\"'\s,&<>]+")


def fetch(url, binary=False):
    key = hashlib.sha1(url.encode()).hexdigest()[:16]
    path = os.path.join(CACHE, key)
    if REFRESH or not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (static-export)"})
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
        with open(path, "wb") as f:
            f.write(data)
    with open(path, "rb") as f:
        data = f.read()
    return data if binary else data.decode("utf-8")


failed = []
asset_map = {}  # remote url -> local filename (inside assets/)


def local_asset(url):
    """Download a CDN asset once and return its file name inside dist/assets."""
    if url in asset_map:
        return asset_map[url]
    name = urllib.parse.unquote(url.split("?")[0]).rsplit("/", 1)[-1]
    name = re.sub(r"[^A-Za-z0-9._-]+", "-", name).strip("-") or "asset"
    base, ext = os.path.splitext(name)
    used = set(asset_map.values())
    i = 2
    while name in used:
        name = f"{base}-{i}{ext}"
        i += 1
    try:
        data = fetch(url, binary=True)
    except Exception as e:  # keep going; report at the end
        failed.append((url, str(e)))
        return url.rsplit("/", 1)[-1]
    with open(os.path.join(DIST, "assets", name), "wb") as f:
        f.write(data)
    asset_map[url] = name
    return name


def out_dir_for(page):
    return os.path.join(DIST, page.strip("/"))


def rel_prefix(page):
    depth = len([p for p in page.strip("/").split("/") if p])
    return "../" * depth if depth else "./"


def rel_link(target, page):
    """Turn '/about#x' into a relative link from `page`."""
    path, _, frag = target.partition("#")
    path = LINK_REMAP.get(path.rstrip("/") or "/", path)
    p = path.strip("/")
    link = rel_prefix(page) + (p + "/" if p else "")
    if link == "./":
        link = "./"
    return link + ("#" + frag if frag else "")


def build_css():
    html = fetch(BASE + "/")
    css_url = re.search(r'href="([^"]+webflow\.shared[^"]+\.css)"', html).group(1)
    css = fetch(css_url)
    css = CDN_RE.sub(lambda m: "../assets/" + local_asset(m.group(0)), css)
    os.makedirs(os.path.join(DIST, "css"), exist_ok=True)
    with open(os.path.join(DIST, "css", "webflow.css"), "w") as f:
        f.write(css)


def build_page(page):
    html = fetch(BASE + page)
    prefix = rel_prefix(page)

    # Swap every CDN url (src, srcset, inline styles, data-* attrs) for a local copy.
    def repl(m):
        url = m.group(0)
        if url.endswith(".js") or url.endswith(".css"):
            return url  # runtime files are removed below
        return prefix + "assets/" + local_asset(url)

    html = CDN_RE.sub(repl, html)
    soup = BeautifulSoup(html, "html.parser")

    # --- head / html cleanup ------------------------------------------------
    for c in soup.find_all(string=lambda s: isinstance(s, Comment)):
        if "Webflow" in c or "webflow" in c:
            c.extract()
    h = soup.html
    for a in list(h.attrs):
        if a.startswith("data-wf"):
            del h[a]
    gen = soup.find("meta", attrs={"name": "generator"})
    if gen:
        gen.decompose()
    for link in soup.find_all("link"):
        rel = link.get("rel") or []
        href = link.get("href", "")
        if "preconnect" in rel and "website-files" in href:
            link.decompose()
        elif "stylesheet" in rel and "webflow" in href:
            link["href"] = prefix + "css/webflow.css"
            for a in ("integrity", "crossorigin"):
                link.attrs.pop(a, None)
            extra = soup.new_tag("link", rel="stylesheet", href=prefix + "css/extra.css", type="text/css")
            link.insert_after(extra)

    # Webflow's "hide until IX3 has run" style: keep it, but key it to our own runtime.
    for style in soup.find_all("style"):
        if "w-mod-ix3" in (style.string or ""):
            style.string = style.string.replace(":not(.w-mod-ix3)", ":not(.anim-ready)")
            style["data-anim-hide"] = ""

    # --- scripts --------------------------------------------------------------
    for s in soup.find_all("script"):
        src = s.get("src", "")
        txt = s.string or ""
        if "w-mod-" in txt:
            # keep the tiny class bootstrap (w-mod-js / w-mod-touch) + safety net
            s.string = txt.strip() + (
                ";setTimeout(function(){document.documentElement.classList.add('anim-ready')},4000);"
            )
            continue
        s.decompose()

    body = soup.body
    scripts = ["js/gsap.min.js", "js/ScrollTrigger.min.js", "js/SplitText.min.js"]
    if soup.select("[data-animation-type=lottie]"):
        scripts.append("js/lottie_light.min.js")
    scripts.append("js/site.js")
    for src in scripts:
        body.append(soup.new_tag("script", src=prefix + src))

    # --- markup cleanup ---------------------------------------------------------
    for el in soup.select(".w-dyn-empty.w-dyn-hide"):
        el.decompose()
    # Background video: Webflow's runtime isn't needed, native autoplay handles it.
    for v in soup.select(".w-background-video video"):
        v.attrs.pop("data-wf-ignore", None)
        v.attrs.pop("id", None)
        poster = re.search(r'url\("?([^")]+)"?\)', v.get("style", ""))
        if poster:
            v["poster"] = poster.group(1)
    for el in soup.select("[data-wf-ignore]"):
        del el["data-wf-ignore"]

    # Template-vendor promo button ("Use for free") that the template ships with.
    for el in soup.select("a.buy-template"):
        el.decompose()

    # Footer: drop the Webflow-template doc links and the "Powered by Webflow" credit.
    for a in soup.select("a.footer_template-link"):
        if a.get("href", "").startswith(DROP_LINK_PREFIXES):
            a.decompose()
    for wrap in soup.select(".footer_template-links"):
        if not wrap.find("a"):
            wrap.decompose()
    for cp in soup.select(".footer_copyright"):
        if "Powered by" in cp.get_text():
            div = cp.find_previous_sibling(class_="footer_legal-divider")
            if div:
                div.decompose()
            cp.decompose()

    # Contact form: Webflow form handling is gone; site.js turns it into a mailto: (see README).
    for form in soup.select("form[data-wf-page-id]"):
        for a in ("data-wf-page-id", "data-wf-element-id"):
            form.attrs.pop(a, None)
        if CONTACT_ACTION:
            form["data-action"] = CONTACT_ACTION
        if CONTACT_MAILTO:
            form["data-mailto"] = CONTACT_MAILTO

    # --- links -----------------------------------------------------------------
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if href.startswith("/") and not href.startswith("//"):
            if href.startswith(DROP_LINK_PREFIXES):
                a["href"] = rel_link("/", page)
            else:
                a["href"] = rel_link(href, page)
        elif href == "#" and "Go to homepage" in a.get_text():
            a["href"] = rel_link("/", page)

    out = out_dir_for(page)
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "index.html"), "w") as f:
        f.write(str(soup))
    print("built", page)


def build_404():
    """Webflow serves the 404 page for unknown urls; render it as 404.html."""
    page = "/__404__"
    try:
        fetch(BASE + page)
    except urllib.error.HTTPError as e:
        html = e.read().decode("utf-8")
        key = hashlib.sha1((BASE + page).encode()).hexdigest()[:16]
        with open(os.path.join(CACHE, key), "w") as f:
            f.write(html)
    build_page(page)
    # build_page wrote dist/__404__/index.html using a 1-level prefix; use absolute-root
    # links for 404 since hosts serve it at arbitrary paths.
    src = os.path.join(DIST, "__404__", "index.html")
    with open(src) as f:
        html = f.read()
    html = re.sub(r'(?<=["\s])\.\./', '/', html)
    with open(os.path.join(DIST, "404.html"), "w") as f:
        f.write(html)
    shutil.rmtree(os.path.join(DIST, "__404__"))


def main():
    if os.path.exists(DIST):
        shutil.rmtree(DIST)
    os.makedirs(os.path.join(DIST, "assets"))
    os.makedirs(os.path.join(DIST, "js"))
    build_css()
    for p in PAGES:
        build_page(p)
    build_404()
    for f in os.listdir(VENDOR):
        shutil.copy(os.path.join(VENDOR, f), os.path.join(DIST, "js", f))
    shutil.copy(os.path.join(SRC, "site.js"), os.path.join(DIST, "js", "site.js"))
    shutil.copy(os.path.join(SRC, "extra.css"), os.path.join(DIST, "css", "extra.css"))
    print(f"{len(asset_map)} assets")
    for u, e in failed:
        print("FAILED", e, u)


if __name__ == "__main__":
    main()
