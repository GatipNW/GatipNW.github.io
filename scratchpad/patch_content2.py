import io
p='js/data/content.js'; s=io.open(p,encoding='utf-8').read()
rep = [
# ---- 1) วีซ่า: ไม่รับรองผล ----
("{ k: 'สถานะการทำงาน', v: 'อยู่ประเทศไทย — การทำงานที่ญี่ปุ่นต้องขอวีซ่าทำงาน · วุฒิ ป.ตรี Business Japanese ตรงกับเงื่อนไขวีซ่า 技術・人文知識・国際業務' }",
 "{ k: 'สถานะการทำงาน', v: 'อยู่ประเทศไทย — หากรับงานในญี่ปุ่นต้องดำเนินการเรื่องวีซ่าทำงาน (ยินดีเตรียมเอกสารฝั่งผู้สมัคร)' }"),
("{ k: 'Work status', v: 'Based in Thailand — a Japanese work visa would be required; B.A. in Business Japanese meets the Engineer/Specialist in Humanities/International Services criteria' }",
 "{ k: 'Work status', v: 'Based in Thailand — a work visa would need to be arranged for a role in Japan (happy to prepare the applicant-side paperwork)' }"),
("{ k: '在留資格', v: '現在タイ在住 — 日本での就業には在留資格の取得が必要。学士号（ビジネス日本語）を有し、「技術・人文知識・国際業務」の要件に該当' }",
 "{ k: '在留資格', v: '現在タイ在住 — 日本での就業には在留資格の取得手続きが必要です（申請者側の書類準備には対応いたします）' }"),
# ---- 4) Summary 4 ประโยคสั้น ----
("""        'ทำงาน localization เกม, LQA และการตลาดสำหรับตลาดไทย — ญี่ปุ่น / อังกฤษ → ไทย · ปัจจุบันเป็น Thai Localization & LQA ที่ DIGITAL HEARTS (Thailand) และ Thailand Localization & Marketing Manager ที่ Sticky Rice Games',
        'ส่งเกมที่มีภาษาไทยขึ้น Steam แล้ว 13 เกม แปลและตรวจแก้กว่า 1,000,000 ตัวอักษร พร้อมคลังศัพท์และ style guide ที่ใช้ร่วมกัน · LQA บนเครื่องคอนโซลจริงกับเกม AAA โดยทีมมอบหมายให้เป็นผู้ตัดสินใจข้อความไทยขั้นสุดท้าย',
        'นอกเหนือจากงานแปล: ประสานงานอีเวนต์และเป็นล่ามที่พาวิลเลียน JETRO (Thailand Game Show 2024–2025), ดูแลโซน NicoNico Stage ที่ AFA Bangkok และทำช่อง YouTube เกี่ยวกับเกมและป๊อปคัลเจอร์ญี่ปุ่น',
        'เคยทำงานที่โตเกียว 3 เดือน (โครงการ Tokyo Internship) — มองหางานในอุตสาหกรรมเกม/บันเทิงที่ญี่ปุ่น',""",
 """        'ทำงาน localization เกม, LQA และการตลาดสำหรับตลาดไทย จากภาษาญี่ปุ่นและอังกฤษเป็นไทย',
        'ผลงานที่เผยแพร่แล้ว 13 เกมบน Steam และงาน LQA บนเครื่องคอนโซลกับเกมระดับ AAA (รายละเอียดอยู่ภายใต้ NDA)',
        'มีประสบการณ์เสริมด้านงานอีเวนต์เกม ล่ามญี่ปุ่น–ไทย และช่อง YouTube เกี่ยวกับเกมและ Japanese pop culture',
        'มองหางานในอุตสาหกรรมเกมและบันเทิง โดยสนใจญี่ปุ่นเป็นเป้าหมายหลัก',"""),
("""        'Game localization, LQA and marketing for the Thai market — Japanese / English → Thai. Currently Thai Localization & LQA at DIGITAL HEARTS (Thailand) and Thailand Localization & Marketing Manager at Sticky Rice Games',
        '13 titles shipped with Thai on Steam, 1,000,000+ characters translated and edited, with a shared glossary and style guide; console LQA on AAA titles where the team trusts me with the final call on Thai wording',
        'Beyond translation: event coordination and interpreting at the JETRO pavilion (Thailand Game Show 2024–2025), NicoNico Stage at AFA Bangkok, and a YouTube channel about games and Japanese pop culture',
        'Worked in Tokyo for 3 months (Tokyo Internship programme) — seeking a role in the game or entertainment industry in Japan',""",
 """        'I work in game localization, LQA and marketing for the Thai market, from Japanese and English into Thai.',
        '13 titles shipped with Thai on Steam, plus console LQA on AAA titles (details under NDA).',
        'Additional experience in game events, Japanese–Thai interpreting, and a YouTube channel about games and Japanese pop culture.',
        'Seeking a role in the game or entertainment industry, with Japan as my main target.',"""),
("""        'ゲームのタイ語ローカライズ・LQA・タイ市場向けマーケティングに従事（日本語 / 英語 → タイ語）。現在は DIGITAL HEARTS（タイランド）でタイ語ローカライズ・LQA、Sticky Rice Games でタイ担当ローカライズ＆マーケティングマネージャーを務めています',
        'Steamで13タイトルのタイ語版をリリース、累計100万文字以上を翻訳・校正（用語集・スタイルガイドを整備）。AAA家庭用タイトルの実機LQAでは、タイ語表現の最終判断を任されています',
        '翻訳にとどまらず、JETROジャパンパビリオン（Thailand Game Show 2024–2025）での通訳・出展者対応、AFA Bangkok ニコニコステージのゾーン運営、ゲーム・日本のポップカルチャーを扱うYouTubeチャンネルの運営経験があります',
        '東京都主催プログラムで東京に3か月勤務した経験があり、日本のゲーム・エンタメ業界での就業を希望しています',""",
 """        'ゲームのタイ語ローカライズ・LQA・タイ市場向けマーケティングに従事しています（日本語・英語 → タイ語）。',
        'Steamで13タイトルのタイ語版をリリースし、AAA家庭用タイトルの実機LQAも担当しています（詳細はNDAのため非公開）。',
        'ゲームイベントの運営、日タイ通訳、ゲーム・日本のポップカルチャーを扱うYouTubeチャンネルの経験もあります。',
        'ゲーム・エンターテインメント業界での就業を希望しており、特に日本を第一の目標としています。',"""),
# ---- 6) เครดิตท้ายเว็บ: สั้น + About this site (เปิดอ่านเพิ่ม) ----
("      colophon: 'เว็บนี้ผมออกแบบและคุมทิศทางเอง เขียนโค้ดโดยมี Claude เป็นคู่เขียนหลัก · Vanilla JS + Canvas 2D ไม่ใช้ framework · ฉากและภาพประกอบเจนด้วยสคริปต์ Python · ผมเทสและตัดสินใจทุกอย่างเอง — ตัวเว็บก็นับเป็นผลงานอีกชิ้นหนึ่ง',",
 """      colophon: 'เว็บนี้ผมออกแบบ กำกับทิศทาง และตัดสินใจทุกอย่างเอง — ตัวเว็บนับเป็นผลงานอีกชิ้นหนึ่ง',
      aboutHead: 'เกี่ยวกับเว็บนี้',
      about: [
        'แนวคิด โครงสร้าง เนื้อหา และการตัดสินใจด้านดีไซน์ทั้งหมดเป็นของผม โค้ดเขียนร่วมกับ Claude (AI) เป็นคู่เขียนหลัก',
        'Vanilla JS + Canvas 2D ไม่ใช้ framework · ฉากห้องสมุด สไลด์ และโลโก้เจนด้วยสคริปต์ Python (numpy/pillow) · ตู้เกม ชั้นหนังสือ และวัตถุในห้องวาดด้วยโค้ด · ตัวละครกระติ๊บเป็นภาพวาดเดิม ทำแอนิเมชันด้วยโค้ด (ไม่ได้สร้างสไปรต์ใหม่)',
        'ทดสอบด้วยสคริปต์อัตโนมัติ (Edge headless) และตรวจด้วยตาบน desktop และมือถือก่อนขึ้นเว็บทุกครั้ง',
      ],"""),
("      colophon: 'I designed and art-directed this site myself and wrote the code with Claude as my main pair-programmer · vanilla JS + Canvas 2D, no framework · the scenes and illustrations are generated by Python scripts · the testing and every design call were mine — the site itself is part of the portfolio.',",
 """      colophon: 'I designed and directed this site and made every call on it — the site itself is part of the portfolio.',
      aboutHead: 'About this site',
      about: [
        'Concept, structure, content and all design decisions are mine; the code was written together with Claude (AI) as my main pair-programmer.',
        'Vanilla JS + Canvas 2D, no framework · the library scene, showcase slides and logo cards are generated by Python scripts (numpy/pillow) · cabinets, book sets and props are drawn in code · the mascot is the original illustration, animated in code (no new sprite sheet was made).',
        'Tested with automated scripts (headless Edge) and checked by eye on desktop and mobile before each release.',
      ],"""),
("      colophon: 'このサイトは自ら設計・アートディレクションし、Claudeをペアプログラマーとしてコードを書きました · Vanilla JS + Canvas 2D、フレームワーク不使用 · シーンとイラストはPythonスクリプトで生成 · テストとすべての判断は自分自身で行いました — サイト自体もポートフォリオの一部です。',",
 """      colophon: 'このサイトは自ら設計・ディレクションし、すべての判断を行いました — サイト自体もポートフォリオの一部です。',
      aboutHead: 'このサイトについて',
      about: [
        'コンセプト・構成・内容・デザイン上の判断はすべて本人によるものです。コードはClaude（AI）をペアプログラマーとして共同で作成しました。',
        'Vanilla JS + Canvas 2D、フレームワーク不使用 · 図書館のシーン、スライド、ロゴカードはPythonスクリプト（numpy/pillow）で生成 · 筐体・本棚・小物はコードで描画 · マスコットは元のイラストをコードでアニメーション（新規スプライトは作成していません）',
        '公開前に自動テスト（ヘッドレスEdge）とデスクトップ・モバイルでの目視確認を行っています。',
      ],"""),
# ---- 5) label ที่เคย hardcode → ui.* ----
("      mute: 'เปิด/ปิดเสียง',\n      home: 'กลับหน้าแรก',",
 "      mute: 'เปิด/ปิดเสียง',\n      home: 'กลับหน้าแรก',\n      playVideo: 'เล่นคลิป',\n      slide: 'สไลด์',\n      sections: 'หัวข้อ',\n      interactBtn: 'เปิดวัตถุที่อยู่ใกล้',\n      aboutToggle: 'อ่านเพิ่ม',"),
("      mute: 'Sound on/off',\n      home: 'Back to the front page',",
 "      mute: 'Sound on/off',\n      home: 'Back to the front page',\n      playVideo: 'Play video',\n      slide: 'Slide',\n      sections: 'Sections',\n      interactBtn: 'Open the nearby object',\n      aboutToggle: 'Read more',"),
("      mute: 'サウンド オン/オフ',\n      home: 'トップページへ戻る',",
 "      mute: 'サウンド オン/オフ',\n      home: 'トップページへ戻る',\n      playVideo: '動画を再生',\n      slide: 'スライド',\n      sections: 'セクション',\n      interactBtn: '近くのオブジェクトを開く',\n      aboutToggle: '詳しく見る',"),
]
for a,b in rep:
    assert a in s, a[:80]
    s=s.replace(a,b)
io.open(p,'w',encoding='utf-8',newline='\n').write(s)
print('content ok')
