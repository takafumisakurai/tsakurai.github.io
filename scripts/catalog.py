"""Update static Japanese pages, social metadata and the public URL list.
Run with python3 scripts/catalog.py after editing a translated lab or its title.
"""
from html import escape, unescape
from pathlib import Path
import re
import sys

sys.dont_write_bytecode = True
from lab_outcomes import OUTCOMES
from reader import (ARTICLES, BASE, PROFILE, SITE_ID, article_links, article_path,
                    author, home_schema, localized, reader, structured)

ROOT = Path(__file__).resolve().parents[1]
# Live sending fixtures, sample storefronts and file-comparison utilities stay out of search.
PRIVATE = {'xdm','har-diff','web-sdk','shop','media'}
JP = {
    'incident': ('消えた17件の注文', '100件の注文のうち、レポートに載ったのは83件。Adobe Tagsの条件を調べ、注文IDと金額の再照合から顧客への回答までを体験できます。'),
    'reconcile': ('注文IDの突合', '合計件数が一致しても、欠損と重複は相殺されます。模擬注文の台帳と送信記録、レポートをIDごとに照合できます。'),
    'evar': ('eVarの配分と有効期限', 'Adobe AnalyticsのeVarの配分と有効期限を切り替え、2回の訪問と3件の購入でどのプロモーションに売上が付くかを比較します。'),
    'classification': ('分類ルールと過去の集計', 'Adobe Analyticsの分類ルールを変更し、過去100件の注文からセグメントに含まれる対象がどう変わるかを確かめます。'),
    'profile': ('AEPのプロファイル統合', 'Adobe Experience Platformのマージポリシーを切り替えて、重複する会員情報で採用される値を比較します。'),
    'data-view': ('CJAのデータビュー', 'Customer Journey Analyticsのセッションの区切り方を変え、チャネル別の売上がどう変わるかを比べます。'),
    'flow': ('Web SDKからCJAまでのデータの流れ', 'Web SDK、Edge、AEP、CJAを通る購入データを段階ごとに追跡し、どこでレポートとの差が生じるかを試せます。'),
    'tags': ('Adobe Tagsの発火条件', 'Adobe Tagsの条件と実行順を変更して、簡易購入の欠落と二重送信の原因を調べます。'),
    'attribution': ('アトリビューションの比較', '購入前の接点と集計対象期間を変え、初回接触や最終接触など5種類のモデルで売上の配分を比較します。'),
    'migration': ('Web SDK移行の検証', 'AppMeasurementとWeb SDKの記録を模擬注文で照合し、件数や金額、購入経路のずれを修正します。'),
    'segments': ('セグメントの範囲を比較', 'ヒット、訪問、訪問者ごとに抽出されるデータを比較し、セグメントの範囲が集計に与える影響を確認します。'),
    'compare': ('Adobe AnalyticsとCJAの比較', '同じ行動履歴を使い、ユーザーIDとセッション設定で訪問者や訪問の集計がどう変わるかを調べます。'),
}
assert JP.keys() == OUTCOMES.keys()
JP['insights'] = ('検証ノート', 'Adobe Analytics、CJA、Web SDKで注文数や売上がずれる原因を調べます。模擬データで再現できる技術解説と、このサイトの計測を検証した記録です。')
CHECK = '--check' in sys.argv
def save(path,s):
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
              'description':desc,'image':props['image'],'author':author(lang)}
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
      <h2 data-ja="模擬データで分かること">Worked example</h2>
      <p data-ja="{escape(jp)}">{escape(example, quote=False)}</p>'''
        for key, item in ARTICLES.items():
            if slug == item['lab']:
                route = localized(article_path(key), lang)
                block += f'''
      <a href="{route}" data-ja="条件と結果の解説を読む →">Read the full investigation →</a>'''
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
    return s.replace('href="/about.html"', 'href="/ja/about.html"').replace(
        'https://experienceleague.adobe.com/en/docs/', 'https://experienceleague.adobe.com/ja/docs/')


urls=['/','/ja/']
home=ROOT/'index.html'
save(home,header(clean(home.read_text()),locales('/') + [home_schema('en')]))
jp_home=ROOT/'ja/index.html'
save(jp_home,header(clean(jp_home.read_text()),[home_schema('ja')]))
for lang in ('en','ja'):
    path=localized(PROFILE,lang)
    save(ROOT/path[1:], reader(PROFILE,lang))
    urls.append(path)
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
                     'web-sdk':'Preview XDM events locally or test a consented Web SDK request in the lab.'}[slug]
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
            lang=lang.replace('>Takafumi Sakurai</a>', '>櫻井崇史</a>')
            lang=re.sub('<title[^>]*>.*?</title>', '<title>Adobe Analytics・CJA・Web SDKの検証ノート｜櫻井崇史</title>', lang)
        lang=reading(japanese_links(lang),slug,'ja')
        lang=lang.replace('<head>','<head>\n  <!-- Generated from '+path+' by scripts/catalog.py -->',1)
        save(ROOT/'ja'/source.relative_to(ROOT),add_meta(lang,slug,path,'ja'))
        urls.append('/ja'+path)
# This index only points at canonical, publicly searchable HTML pages.
guide = ['# Takafumi Sakurai (櫻井崇史)', '',
         'Personal technology lab by a technical support engineer in Tokyo. The portfolio covers Adobe Analytics, Customer Journey Analytics, Adobe Experience Platform and Web SDK. The exercises use synthetic data. The engineering notes distinguish simulations from observations on this site.', '',
         '## Author and guides', '']
for lang in ('en', 'ja'):
    for path,label in [('/', '日本語版' if lang == 'ja' else 'Home'),
                       (PROFILE, '櫻井崇史のプロフィール' if lang == 'ja' else 'About Takafumi Sakurai'),
                       ('/insights.html', '検証ノート' if lang == 'ja' else 'Field notes')]:
        guide.append(f'- [{label}]({BASE+localized(path,lang)})')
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
        if path in ('/',PROFILE,'/insights.html') or path.startswith('/insights/'):
            continue
        page=(ROOT/path[1:]).read_text()
        title=unescape(re.search(r'<title[^>]*>(.*?)</title>', page)[1]).split(' | ')[0]
        desc=unescape(re.search(r'<meta name="description" content="([^"]+)"',page)[1])
        guide.append(f'- [{title}]({BASE+path}) — {desc}')
save(ROOT/'llms.txt','\n'.join(guide)+'\n')

assert len(urls) == len(set(urls))
entries=''.join('  <url><loc>'+BASE+u+'</loc></url>\n' for u in urls)
save(ROOT/'sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+entries+'</urlset>\n')
print(len(urls),'indexable pages,',sum(path.startswith('/ja/') for path in urls),'Japanese URLs')
