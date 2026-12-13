"""Update static Japanese pages, social metadata and the public URL list.
Run with python3 scripts/catalog.py after editing a translated lab or its title.
"""
from html import escape, unescape
from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://www.tsakurai.com'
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
CHECK = '--check' in sys.argv
def save(path,s):
    if path.exists() and path.read_text()==s: return
    if CHECK: raise SystemExit('Regenerate with python3 scripts/catalog.py: '+str(path.relative_to(ROOT)))
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(s)

def clean(s):
    return re.sub(r' *<!-- public catalog -->.*?<!-- end catalog -->\n','',s,flags=re.S)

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
        page={'@context':'https://schema.org','@type':'WebPage','name':title,'url':url,'inLanguage':lang,
              'description':desc,'image':props['image'],'author':{'@type':'Person','name':'Takafumi Sakurai','url':BASE+'/'}}
        extra.append('<script type="application/ld+json">'+json.dumps(page,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+'</script>')
    return header(s,extra)
urls=['/','/ja/']
home=ROOT/'index.html'
save(home,header(clean(home.read_text()),locales('/')))
for card in sorted((ROOT/'image/share').glob('*.png')):
    slug=card.stem
    source=ROOT/(slug+'.html')
    if not source.is_file(): source=ROOT/'lab'/source.name
    if not source.is_file(): source=ROOT/'projects'/source.name
    path='/'+str(source.relative_to(ROOT))
    s=clean(source.read_text())
    s=re.sub(r' *<link rel="canonical" [^>]*>\n','',s)
    if slug not in PRIVATE:
        s=re.sub(r' *<meta name="robots" content="noindex[^"]*">\n','',s)
        urls.append(path)
    if '<meta name="description"' not in s:
        description={'shop':'Compare sample products and inspect a simulated checkout in your browser.',
                     'web-sdk':'Preview XDM events locally or test a consented Web SDK request in the lab.'}[slug]
        s=s.replace('</title>',f'</title>\n  <meta name="description" content="{description}">',1)
    if slug in JP:
        # Use the same localized names for static pages, old ?lang=ja links
        # and manual switches without reloading a simulator in progress.
        title,description=JP[slug]
        for tag,label in [('title',title+' | Takafumi Sakurai'), ('h1',title)]:
            s=re.sub(fr'<{tag}(?: data-ja="[^"]*")?>', f'<{tag} data-ja="{escape(label)}">',s,count=1)
    save(source,add_meta(s,slug,path))
    if slug in JP:
        lang=translate(s.replace('<html lang="en">','<html lang="ja" data-locale="ja">'))
        lang=re.sub('<meta name="description" content="[^"]+">',f'<meta name="description" content="{description}">',lang)
        lang=lang.replace('<head>','<head>\n  <!-- Generated from '+path+' by scripts/catalog.py -->',1)
        save(ROOT/'ja'/'lab'/source.name,add_meta(lang,slug,path,'ja'))
        urls.append('/ja'+path)
entries=''.join('  <url><loc>'+BASE+u+'</loc></url>\n' for u in urls)
save(ROOT/'sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+entries+'</urlset>\n')
print(len(urls),'indexable pages,',len(JP)+1,'Japanese URLs')
