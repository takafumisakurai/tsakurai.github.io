"""Update static Japanese pages, social metadata and the public URL list.
Run with python3 scripts/catalog.py after editing a translated lab or its title.
"""
from html import escape, unescape
from pathlib import Path
import re
import json
import sys

sys.dont_write_bytecode = True
from content_dates import LAST_MODIFIED
from lab_outcomes import OUTCOMES
from reader import (ARTICLES, BASE, SITE_ID, article_links, article_path,
                    home_schema, localized, reader, structured)

ROOT = Path(__file__).resolve().parents[1]
# Live sending fixtures, sample storefronts and file-comparison utilities stay out of search.
PRIVATE = {'xdm','har-diff','web-sdk','shop','media'}
JP = {
    'incident': ('消えた17件の注文', '受注台帳の注文100件のうち、レポートに載ったのは83件です。Adobe Tagsの設定を見直し、修正後の注文IDと金額を照合して、お客様への回答を作成します。'),
    'reconcile': ('注文IDの突合', '台帳とレポートの注文数が同じでも、計上漏れと重複が隠れていることがあります。受注台帳、送信記録、レポートを注文IDごとに照合します。'),
    'evar': ('eVarの配分と有効期限', 'Adobe AnalyticsでeVarの配分方法と有効期限を変え、2回の訪問で発生した3件の購入がどのプロモーションの売上になるかを比べます。'),
    'classification': ('分類ルールと過去の集計', '100件の注文データを使い、Adobe Analyticsの分類ルールを変えると、過去のどの注文がセグメントに含まれるようになるかを調べます。'),
    'profile': ('AEPのプロファイル統合', 'Adobe Experience Platformの結合ポリシーを切り替え、会員情報が食い違うときにどの値が採用されるかを比べます。'),
    'data-view': ('CJAのデータビュー', 'Customer Journey Analyticsでセッションの区切り方を変えると、チャネル別の売上がどう変わるかを確かめます。'),
    'flow': ('Web SDKからCJAまでのデータの流れ', 'Web SDKからEdge、AEPを経てCJAに届くまでの購入データを追い、どの段階で注文数に差が生じるかを調べます。'),
    'tags': ('Adobe Tagsの発火条件', 'Adobe Tagsの発火条件とルールの実行順を変え、簡易購入が計測されない原因や、注文が二重に送信される原因を調べます。'),
    'attribution': ('アトリビューションの比較', '購入前の接点や集計対象期間を変え、初回接触や最終接触など5つのモデルで売上の配分を比べます。'),
    'migration': ('Web SDK移行の検証', 'サンプルの注文を使ってAppMeasurementとWeb SDKの記録を照合し、注文数や金額、購入方法のずれを修正します。'),
    'segments': ('セグメントの範囲を比較', 'ヒット、訪問、訪問者の各コンテナで抽出されるデータを比べ、セグメントの範囲が集計に与える影響を確かめます。'),
    'compare': ('Adobe AnalyticsとCJAの比較', '同じ行動履歴を使い、IDの種類や無操作時間の設定によってAdobe Analyticsの訪問数とCJAのセッション数に差が出る理由を調べます。'),
}
assert JP.keys() == OUTCOMES.keys()
JP['insights'] = ('検証ノート', 'Adobe Analytics、CJA、Web SDKで注文数や売上がずれる原因を調べます。サンプルデータで試せる事例と、このサイトで実際に起きた計測トラブルの調査記録を紹介します。')
CHECK = '--check' in sys.argv

# The default copy is static, including on pages where JavaScript is disabled.
NOTICE = {
    'en': 'This is my personal site, not an official website of any company or organization. The views expressed here are my own.',
    'ja': '当サイトは個人で運営しており、特定の企業・団体の公式サイトではありません。掲載内容は運営者個人の見解です。',
}

def with_notice(path, source):
    japanese = path.relative_to(ROOT).parts[0] in ('ja', 'login', 'misc')
    lang = 'ja' if japanese else 'en'
    attrs = ''
    # lab-shell and the home page use data-ja, preserving English on Japanese pages.
    if 'data-reader=' not in source and 'data-guide=' not in source and (
            'js/lab-shell.js' in source or 'js/site.js' in source or path.name == 'advanced.html'):
        attrs = f' data-ja="{escape(NOTICE["ja"])}"'
        if japanese or path.name == 'advanced.html':
            attrs += f' data-en="{escape(NOTICE["en"])}"'
    notice = f'<p class="site-disclaimer"{attrs}>{escape(NOTICE[lang], quote=False)}</p>'
    if source.count('</footer>') != 1:
        raise ValueError(f'Expected one page footer in {path}')
    source = re.sub(r' *<p class="site-disclaimer"[^>]*>[^<]*</p>\n?', '', source)
    before, after = source.split('</footer>')
    indent = re.match(r' *', before.split('\n')[-1])[0]
    return before.rstrip() + '\n' + indent + '  ' + notice + '\n' + indent + '</footer>' + after

catalog_pages = set()

def save(path,s):
    if path.suffix == '.html':
        catalog_pages.add(path)
        s = with_notice(path, s)
    if path.exists() and path.read_text()==s: return
    if CHECK: raise SystemExit('Regenerate with python3 scripts/catalog.py: '+str(path.relative_to(ROOT)))
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(s)

def clean(s):
    return re.sub(r' *<!-- public (catalog|reading) -->.*?<!-- end \1 -->\n','',s,flags=re.S)

def translate(s):
    # Same content hooks as lab-shell.js. data-en preserves the manual switch.
    def swap(m):
        tag,attrs,jp,english=m.groups()
        return '<'+tag+attrs+' data-en="'+escape(unescape(english))+'">'+escape(unescape(jp),quote=False)+'</'+tag+'>'
    return re.sub(r'<([a-z0-9]+)([^<>]*? data-ja="([^"]*)"[^<>]*)>([^<>]*)</\1>',swap,s)
def header(s,items):
    return s.replace('</head>', '  <!-- public catalog -->\n  '+'\n  '.join(items)+'\n  <!-- end catalog -->\n</head>',1)
def locales(path):
    return [f'<link rel="alternate" hreflang="{lang}" href="{BASE}{prefix}{path}">' for lang,prefix in [('en',''),('ja','/ja'),('x-default','')]]
def add_meta(s,slug,path,lang='en'):
    url=BASE+('/ja' if lang=='ja' else '')+path
    title=unescape(re.search(r'<title[^>]*>(.*?)</title>',s)[1])
    desc=unescape(re.search(r'<meta name="description" content="([^"]+)"',s)[1])
    props={'type':'website','locale':'ja_JP' if lang=='ja' else 'en_US','url':url,'title':title,'description':desc,
           'image':BASE+'/image/share/'+slug+'.png','image:width':'1200','image:height':'630','image:alt':title}
    extra=[f'<meta property="og:{key}" content="{escape(value)}">' for key,value in props.items()]
    extra.append('<meta name="twitter:card" content="summary_large_image">')
    if slug in JP: extra.extend(locales(path))
    if slug not in PRIVATE:
        extra.append(f'<link rel="canonical" href="{url}">')
        page={'@type': 'CollectionPage' if slug == 'insights' else 'WebPage',
              'name':title, 'url':url, 'inLanguage':lang, 'isPartOf':{'@id':SITE_ID},
              'description':desc,'image':props['image']}
        extra.append(structured(page))
    return header(s,extra)


def reading(s, slug, lang):
    # Add the same explanatory text to both static and interactive versions.
    ja = lang == 'ja'
    if slug == 'insights':
        label = 'テーマ別の解説' if ja else 'Detailed investigations'
        block = f'''    <section class="investigations">
      <h2>{label}</h2>
      <ul class="directory">
        {article_links(lang)}
      </ul>
    </section>'''
        marker = '    <div class="notebook"'
    else:
        example, jp = OUTCOMES[slug]
        block = f'''    <section class="worked-example">
      <h2 data-ja="データで見る具体例">Worked example</h2>
      <p data-ja="{escape(jp)}">{escape(example, quote=False)}</p>'''
        for key, item in ARTICLES.items():
            if not item.get('advanced') and slug == item['lab']:
                route = localized(article_path(key), lang)
                block += f'''
      <a href="{route}" data-ja="集計条件と結果の解説を読む →">Read the full investigation →</a>'''
        block += '\n    </section>'
        if ja:
            block = translate(block)
        marker = '  </main>'
    assert s.count(marker) == 1, slug
    return s.replace(marker, '    <!-- public reading -->\n'+block+'\n    <!-- end reading -->\n'+marker)


def japanese_links(s):
    for key in JP:
        prefix = '/' if key == 'insights' else '/lab/'
        path = prefix+key+'.html'
        s = s.replace('href="'+path, 'href="/ja'+path)
    return s.replace('https://experienceleague.adobe.com/en/docs/', 'https://experienceleague.adobe.com/ja/docs/')



def advanced_japanese(template):
    # Reuse the live Japanese exercise labels and summaries for the static document.
    raw = (ROOT/'advanced/research.js').read_text().split('Advanced.catalog = ', 1)[1]
    cases, _ = json.JSONDecoder().raw_decode(raw)
    title = 'Adobe AnalyticsとCJAの売上比較・A/Bテストの上級演習 | Takafumi Sakurai'
    summary = '架空のECサイトの注文1,000件を使って、Adobe AnalyticsやCJAの売上が受注台帳と合わない原因や、A/Bテストで購入率が逆転する理由を調べます。'
    url = BASE + '/ja/advanced.html'
    s = template.replace('<html lang="en">', '<html lang="ja">')
    s = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', s)
    s = re.sub(r'(<meta (?:name="description"|property="og:description") content=")[^"]+"', r'\g<1>'+summary+'"', s)
    s = re.sub(r'(<meta property="og:title" content=")[^"]+"', r'\g<1>'+title+'"', s)
    s = s.replace('rel="canonical" href="'+BASE+'/advanced.html"', 'rel="canonical" href="'+url+'"')
    s = s.replace('property="og:url" content="'+BASE+'/advanced.html"', 'property="og:url" content="'+url+'"')
    schema = structured({'@type':'CollectionPage','name':title,'url':url,'inLanguage':'ja',
                         'description':summary,'isPartOf':{'@id':SITE_ID}})
    s = re.sub('<script type="application/ld\\+json">.*?</script>', lambda _:schema, s)
    s = re.sub(r'((?:href|src)=")(advanced/|image/|css/|js/)', r'\1/\2', s)
    s = s.replace('href="/" class="brand"', 'href="/ja/" class="brand"')
    s = s.replace('href="/ja/advanced.html" hreflang="ja"', 'href="/advanced.html" hreflang="en"')
    s = s.replace('Skip to content','本文へ').replace('>Research<','>検証ノート<').replace('>Engineering<','>データと実装<')
    s = s.replace('href="/#lab"', 'href="/ja/#lab"').replace('href="/privacy.html">Privacy', 'href="/privacy.html?lang=ja">プライバシー')
    s = s.replace('>Close<','>閉じる<').replace('>Source<','>ソースコード<')
    s = s.replace('aria-label="Case studies"','aria-label="事例解説"')
    s = re.sub(r'(data-ja="([^"]+)" href=")/insights/([^"]+)">[^<]+</a>', r'\1/ja/insights/\3">\2</a>',s)
    intro = """<h1>売上のずれとA/Bテストの逆転を検証する上級演習</h1>
      <p>架空のECサイト「Kinu Market」の受注台帳によると、注文は1,000件、売上は計1,200万円です。ところが、Adobe Analyticsでは915万6,000円、CJAでは1,101万6,000円です。注文を1件ずつたどり、差額の原因を調べます。</p>
      <noscript>演習を始めるにはJavaScriptを有効にしてください。</noscript>"""
    s = re.sub(r'<h1>Advanced Lab</h1>.*?</noscript>', intro, s, flags=re.S)
    for slug, _, name, _, text, *_ in cases:
        article = f'<article id="{slug}"><h2><a href="#{slug}">{escape(name)}</a></h2><p>{escape(text)}</p></article>'
        s,n = re.subn(f'<article id="{slug}">.*?</article>', lambda _:article, s)
        assert n == 1, slug
    s = s.replace('Find out why past totals change and how selection bias, identity rules and uncertainty affect the results.', '過去の集計が変わる理由を調べます。選択バイアスやIDの統合方法、推定の不確実性が分析結果に与える影響も検証します。')
    return s.replace('Recreate the order ledger, inspect the source code and compare run times.', '同じ受注台帳を再現し、ソースコードを確認して実行時間を比べます。')


advanced = ROOT/'advanced.html'
source = header(clean(advanced.read_text()), locales('/advanced.html'))
save(advanced, source)
save(ROOT/'ja/advanced.html', advanced_japanese(source))

urls=['/','/ja/','/advanced.html','/ja/advanced.html']
home=ROOT/'index.html'
save(home,header(clean(home.read_text()),locales('/') + [home_schema('en')]))
jp_home=ROOT/'ja/index.html'
save(jp_home,header(clean(jp_home.read_text()),[home_schema('ja')]))
for lang in ('en','ja'):
    for slug,entry in ARTICLES.items():
        path=localized(article_path(slug),lang)
        save(ROOT/path[1:], reader(article_path(slug),lang,entry))
        urls.append(path)

for card in sorted((ROOT/'image/share').glob('*.png')):
    slug=card.stem
    source=ROOT/(slug+'.html')
    if not source.is_file(): source=ROOT/'lab'/source.name
    if not source.is_file(): source=ROOT/'projects'/source.name
    path='/'+str(source.relative_to(ROOT))
    s=clean(source.read_text())
    s=re.sub(r' *<link rel="canonical" [^>]*>\n','',s)
    if slug not in PRIVATE:
        # A new social card must never silently re-enable a private page.
        if re.search(r'<meta[^>]+name="robots"[^>]*noindex', s, re.I):
            raise SystemExit('Resolve noindex before adding to the public catalog: '+path)
        urls.append(path)
    if '<meta name="description"' not in s:
        description={'shop':'Compare sample products and inspect a simulated checkout in your browser.',
                     'web-sdk':'Preview XDM events in your browser. If you allow measurement, you can also send a test request with the Web SDK.'}[slug]
        s=s.replace('</title>',f'</title>\n  <meta name="description" content="{description}">',1)
    if slug in OUTCOMES:
        # Use the same localized names for static pages, old ?lang=ja links
        # and manual switches without reloading a simulator in progress.
        title,description=JP[slug]
        for tag,label in [('title',title+' | Takafumi Sakurai'), ('h1',title)]:
            s=re.sub(fr'<{tag}(?: data-ja="[^"]*")?>', f'<{tag} data-ja="{escape(label)}">',s,count=1)
    page = reading(s,slug,'en') if slug in JP else s
    save(source,add_meta(page,slug,path))
    if slug in JP:
        title,description=JP[slug]
        lang=translate(s.replace('<html lang="en">','<html lang="ja" data-locale="ja">'))
        lang=re.sub('<meta name="description" content="[^"]+">',f'<meta name="description" content="{description}">',lang)
        if slug == 'insights':
            lang=lang.replace('lang="en" data-reader="/ja/insights.html"', 'lang="ja" data-reader="/insights.html"')
            lang=re.sub('<title[^>]*>.*?</title>', '<title>Adobe Analytics・CJA・Web SDKの検証ノート | Takafumi Sakurai</title>', lang)
        lang=reading(japanese_links(lang),slug,'ja')
        lang=lang.replace('<head>','<head>\n  <!-- Generated from '+path+' by scripts/catalog.py -->',1)
        save(ROOT/'ja'/source.relative_to(ROOT),add_meta(lang,slug,path,'ja'))
        urls.append('/ja'+path)
# Include standalone pages and noindex demos that have no catalog entry.
for path in sorted(ROOT.rglob('*.html')):
    if path in catalog_pages or path.is_symlink():
        continue
    if any(part.startswith('.') or part in ('node_modules', 'tests') for part in path.relative_to(ROOT).parts):
        continue
    save(path, path.read_text())

# This index only points at canonical, publicly searchable HTML pages.
guide = ['# Takafumi Sakurai', '',
         'Explore Adobe Analytics, Customer Journey Analytics, Adobe Experience Platform and the Web SDK through interactive labs and technical notes. The exercises use simulated data. The engineering notes also document tracking issues observed on this site.', '',
         '## Home and guides', '']
for lang in ('en', 'ja'):
    for path,label in [('/', '日本語ガイド' if lang == 'ja' else 'Home'),
                       ('/insights.html', '検証ノート' if lang == 'ja' else 'Insights')]:
        guide.append(f'- [{label}]({BASE+localized(path,lang)})')
guide.append(f'- [上級演習]({BASE}/ja/advanced.html)')
guide += ['', '## Investigations', '']
for key, entry in ARTICLES.items():
    for lang in ('en', 'ja'):
        route = localized(article_path(key),lang)
        label = entry[lang]['title']
        guide.append(f'- [{label}]({BASE+route})')
for heading, matches in [('Engineering and projects', lambda p: not p.startswith(('/lab/', '/ja/'))),
                         ('Labs', lambda p: p.startswith('/lab/')),
                         ('日本語のラボ', lambda p: p.startswith('/ja/lab/'))]:
    guide += ['', '## '+heading, '']
    for path in sorted(filter(matches, urls)):
        if path in ('/','/insights.html') or path.startswith('/insights/'):
            continue
        page=(ROOT/path[1:]).read_text()
        title=unescape(re.search(r'<title[^>]*>(.*?)</title>', page)[1]).split(' | ')[0]
        desc=unescape(re.search(r'<meta name="description" content="([^"]+)"',page)[1])
        guide.append(f'- [{title}]({BASE+path}) — {desc}')
save(ROOT/'llms.txt','\n'.join(guide)+'\n')

assert len(urls) == len(set(urls))
unmatched = set(urls) ^ LAST_MODIFIED.keys()
if unmatched:
    raise SystemExit('Update the canonical paths in scripts/content_dates.py: '+', '.join(sorted(unmatched)))
entries = ''.join(
    f'  <url><loc>{BASE}{u}</loc><lastmod>{LAST_MODIFIED[u].isoformat()}</lastmod></url>\n'
    for u in urls
)
save(ROOT/'sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+entries+'</urlset>\n')
print(len(urls),'indexable pages,',sum(path.startswith('/ja/') for path in urls),'Japanese URLs')
