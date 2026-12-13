"""Static, linked profile and case notes. The language switch never gates article text."""
from datetime import date
from html import escape
import json
from articles import ARTICLES

BASE = 'https://www.tsakurai.com'
LINKEDIN = 'https://www.linkedin.com/in/stakafumi'
PROFILE = '/about.html'
AUTHOR_ID = BASE + PROFILE + '#person'
SITE_ID = BASE + '/#website'
PUBLISHED = date(2026, 12, 13)


def localized(path, lang):
    return ('/ja' if lang == 'ja' else '') + path


def author(lang, full=False):
    name, other = ('櫻井崇史', 'Takafumi Sakurai') if lang == 'ja' else ('Takafumi Sakurai', '櫻井崇史')
    data = {'@type': 'Person', '@id': AUTHOR_ID, 'name': name, 'alternateName': other,
            'url': BASE + localized(PROFILE, lang)}
    if full:
        data.update(jobTitle='テクニカルサポートエンジニア' if lang == 'ja' else 'Technical Support Engineer',
                    sameAs=[LINKEDIN], knowsAbout=['Adobe Analytics', 'Customer Journey Analytics',
                    'Adobe Experience Platform', 'Adobe Experience Platform Web SDK', 'Technical support'])
    return data


def structured(data):
    body = json.dumps({'@context': 'https://schema.org', **data}, ensure_ascii=False,
                      separators=(',', ':')).replace('<', r'\u003c')
    return '<script type="application/ld+json">' + body + '</script>'


def home_schema(lang):
    title = 'Takafumi Sakurai'
    if lang == 'en':
        return structured({'@type': 'WebSite', '@id': SITE_ID, 'url': BASE+'/', 'name': title,
                           'inLanguage': ['en', 'ja'], 'creator': author(lang)})
    return structured({'@type': 'CollectionPage', 'url': BASE+'/ja/', 'inLanguage': lang,
                       'name': '櫻井崇史｜データ分析と技術サポートの実践ラボ',
                       'isPartOf': {'@id': SITE_ID}, 'author': author(lang)})


def article_path(slug):
    return '/insights/' + slug + '.html'


def article_links(lang):
    items = []
    for slug, entry in ARTICLES.items():
        url = localized(article_path(slug), lang)
        items.append(f'<li><a href="{url}">{escape(entry[lang]["title"])}</a></li>')
    return '\n        '.join(items)


def profile(lang):
    ja = lang == 'ja'
    title = ('櫻井崇史（Takafumi Sakurai）｜データ分析と技術サポート' if ja else
             'Takafumi Sakurai (櫻井崇史) | Analytics & technical support')
    summary = ('櫻井崇史（Takafumi Sakurai）は東京のテクニカルサポートエンジニアです。Adobe Analytics、CJA、AEP、Web SDKの計測を、模擬データと自作ツールで検証しています。' if ja else
               'Takafumi Sakurai (櫻井崇史) is a technical support engineer in Tokyo. His independent lab explores Adobe Analytics, Customer Journey Analytics, AEP and Web SDK.')
    intro = ('東京でテクニカルサポートエンジニアとして働いています。注文台帳とレポートの数字が合わないとき、どこを調べれば原因が分かるか。このサイトでは、その調査を自分の手で試せるようにしました。' if ja else
             'I’m a technical support engineer in Tokyo. When a store records a sale but the report misses it, where do you look first? I build tools that let you work through that question one order at a time.')
    approach = ('データ分析とテクニカルアカウントマネジメントの経験を生かし、クリックから集計までを追っています。Adobe AnalyticsとCustomer Journey Analytics（CJA）の数値を比べる際は、まず同じ人と時間帯を対象にしているかを確かめます。' if ja else
                'My background is in data analysis and technical account management. When comparing Adobe Analytics with Customer Journey Analytics (CJA), I start by checking how each system identifies people and where it draws session boundaries.')
    method = ('Adobe Experience Platform（AEP）やWeb SDKのラボでは、同じ注文IDを使って送信データと集計結果を照合できます。例に使う注文や会員は架空です。この個人サイトでの検証とアドビの公式仕様は、記事内で区別しています。' if ja else
              'In the Adobe Experience Platform (AEP) and Web SDK labs you can follow one order ID from the browser to a report. I use fictional orders and customer records. The notes distinguish these experiments from Adobe’s product documentation.')
    label = '櫻井崇史' if ja else 'Takafumi Sakurai'
    alternate = 'Takafumi Sakurai' if ja else '櫻井崇史'
    content = f"""
    <section class="bio-hero hero" id="person">
      <div>
        <p class="lab-kicker" lang="en">About &nbsp; / &nbsp; Tokyo, Japan</p>
        <h1>{label}</h1>
        <p class="other-name" lang="{'en' if ja else 'ja'}">{alternate}</p>
        <p class="lede">{intro}</p>
        <div class="lab-actions">
          <a class="lab-button" href="{localized('/lab/incident.html',lang)}">{'消えた17件を調査する' if ja else 'Trace 17 missing orders'} →</a>
          <a href="{LINKEDIN}" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
        </div>
      </div>
      <canvas width="1160" height="928" aria-hidden="true"></canvas>
    </section>
    <section class="reader-row">
      <h2>{'調査の進め方' if ja else 'How I investigate'}</h2>
      <div><p>{approach}</p><p>{method}</p></div>
    </section>
    <section class="reader-row">
      <h2>{'検証記事' if ja else 'Investigations'}</h2>
      <ul class="directory">
        {article_links(lang)}
      </ul>
    </section>"""
    return title, summary, content, {'@type': 'ProfilePage', 'mainEntity': author(lang, True)}


def article(entry, lang):
    ja = lang == 'ja'
    note = entry[lang]
    title = escape(note['title'])
    day = PUBLISHED
    display_date = (f'{day.year}年{day.month}月{day.day}日' if ja else
                    f'{day.day} {day.strftime("%B")} {day.year}')
    sections = [f'<section><h2>{escape(heading)}</h2><p>{escape(text)}</p></section>'
                for heading, text in note['sections']]
    headings = ''.join(f'<th scope="col">{escape(value)}</th>' for value in note['columns'])
    rows = []
    for first, *cells in note['rows']:
        values = ''.join(f'<td>{escape(value)}</td>' for value in cells)
        rows.append(f'<tr><th scope="row">{escape(first)}</th>{values}</tr>')
    sources = '\n          '.join(f'<li><a href="{escape(url)}" rel="noopener noreferrer" target="_blank">{escape(label)} ↗</a></li>'
                                  for label, url in note['sources'])
    profile_path = localized(PROFILE, lang)
    lab_url = localized('/lab/' + entry['lab'] + '.html', lang) + entry['hash']
    notes_url = localized('/insights.html', lang) + ('#' + entry['note'] if entry['note'] else '')
    content = f"""
    <article class="investigation">
      <header>
        <a class="lab-kicker" href="{localized('/insights.html',lang)}">{'検証ノート' if ja else 'Insights'} / {'技術解説' if ja else 'Investigation'}</a>
        <h1>{title}</h1>
        <p class="lede">{escape(note['summary'])}</p>
        <p class="byline"><a href="{profile_path}" rel="author">{author(lang)['name']}</a>
          <time datetime="{day.isoformat()}">{display_date}</time></p>
      </header>
      <div class="reading">
        {sections[0]}
        <table>
          <caption>{escape(note['caption'])}</caption>
          <thead><tr>{headings}</tr></thead>
          <tbody>{''.join(rows)}</tbody>
        </table>
        <a class="lab-button" href="{lab_url}">{escape(note['action'])} →</a>
        {''.join(sections[1:])}
        <section class="references"><h2>{'アドビ公式資料' if ja else 'Adobe documentation'}</h2>
          <ul class="directory">{sources}</ul>
        </section>
        <a class="return" href="{notes_url}">← {'検証ノートに戻る' if ja else 'Back to field notes'}</a>
      </div>
    </article>"""
    meta = {'@type': 'Article', 'headline': note['title'], 'author': author(lang),
            'datePublished': day.isoformat(), 'dateModified': day.isoformat(),
            'citation': [url for _, url in note['sources']]}
    return note['title']+('｜櫻井崇史' if ja else ' | Takafumi Sakurai'), note['summary'], content, meta


def reader(path, lang, entry=None):
    ja = lang == 'ja'
    other = localized(path, 'en' if ja else 'ja')
    url = BASE + localized(path, lang)
    title, summary, body, meta = article(entry, lang) if entry else profile(lang)
    image = BASE + ('/image/share/'+entry['lab']+'.png' if entry else '/image/lab-cover.png')
    meta.update(url=url, name=title, inLanguage=lang, description=summary, image=image,
                isPartOf={'@id': SITE_ID})
    extra_scripts = '' if entry else ('  <script defer src="/js/signals.js"></script>\n'
                                      '  <script defer src="/js/guide-jp.js"></script>\n')
    return f"""<!doctype html>
<html lang="{lang}" data-reader="{other}">
<head>
  <!-- Generated by scripts/catalog.py using scripts/reader.py and scripts/articles.py -->
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'">
  <title>{escape(title)}</title>
  <meta name="description" content="{escape(summary)}">
  <meta name="author" content="{author(lang)['name']}">
  <link rel="canonical" href="{url}">
  <link rel="alternate" hreflang="en" href="{BASE+path}">
  <link rel="alternate" hreflang="ja" href="{BASE+'/ja'+path}">
  <link rel="alternate" hreflang="x-default" href="{BASE+path}">
  <meta property="og:type" content="{'article' if entry else 'profile'}">
  <meta property="og:locale" content="{'ja_JP' if ja else 'en_US'}">
  <meta property="og:url" content="{url}">
  <meta property="og:title" content="{escape(title)}">
  <meta property="og:description" content="{escape(summary)}">
  <meta property="og:image" content="{image}">
  <meta name="twitter:card" content="summary_large_image">
  {structured(meta)}
  <link rel="icon" href="/image/mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/css/lab-shell.css">
  <link rel="stylesheet" href="/css/discovery.css">
  <link rel="stylesheet" href="/css/reader.css">
  <script defer src="/js/lab-shell.js"></script>
{extra_scripts}  <script defer src="/js/resource-links.js"></script>
  <script defer src="/js/discovery.js"></script>
</head>
<body class="lab-page">
  <header data-lab-header="home"></header>
  <main class="lab-main">{body}
  </main>
  <footer class="lab-footer">
    <a href="{localized('/',lang)}">{'ホーム' if ja else 'Home'}</a>
    <a href="{other}" hreflang="{'en' if ja else 'ja'}" lang="{'en' if ja else 'ja'}">{'English' if ja else '日本語'}</a>
    <a href="{localized('/insights.html',lang)}">{'検証ノート' if ja else 'Insights'}</a>
    <a href="/privacy.html{'?lang=ja' if ja else ''}">{'プライバシー・計測設定' if ja else 'Privacy &amp; measurement'}</a>
  </footer>
</body>
</html>
"""
