import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) throw new Error("OPENAI_API_KEY is not configured.");
const model = process.env.OPENAI_MODEL || "gpt-6.3-astra";
const topics = [
  ["01","水道本管工事を発注する前に整理したい情報"],
  ["02","水道本管工事の見積もり依頼で伝えたいこと"],
  ["03","配管工事の現地調査で確認したいポイント"],
  ["04","給排水設備の改修を検討するときの進め方"],
  ["05","建設会社が協力会社へ工事を相談するときの準備"],
  ["06","水道工事の工程調整で共有しておきたいこと"],
  ["07","配管工事の写真を記録・共有する際の注意点"],
  ["08","既設配管の更新工事で事前に確認すること"],
  ["09","法人施設の給排水工事を依頼する際のチェックリスト"],
  ["10","愛知県内で水道工事会社へ相談するときの進め方"]
];
const root = process.cwd();
const historyFile = path.join(root,"content","draft-topic-history.json");
let history=[];
try { history=JSON.parse(await fs.readFile(historyFile,"utf8")); } catch {}
const chosen = topics.find(([,topic])=>!history.includes(topic)) || topics[0];
const [topicId,topic] = chosen;
const prompt = `あなたは日本の水道・配管工事会社のBtoB向け編集者です。
会社名は「株式会社 木村水道店」。愛知県内で水道本管工事を中心に、給排水設備工事・各種配管工事の相談を受ける会社です。
テーマ: ${topic}
読者: 愛知県内の建設会社、土木会社、設備会社、工務店、施設管理担当者。
必須条件:
- 900〜1,300字程度の日本語Markdown記事を作成。
- 会社固有の施工実績、資格、許認可、取引先、価格、工法、施工能力、対応実績を創作・断定しない。
- 法令や自治体・水道事業者の基準を断定せず、案件ごとの確認が必要と説明。
- 施工方法の詳細な手順・安全上の指示を作成せず、発注前の一般的な確認項目に絞る。
- 愛知県内全域は営業エリアの説明に使ってよいが、個別案件の対応可否は条件確認が必要と書く。
- 見出しと箇条書きを含める。問い合わせへの自然な案内と一般情報である旨の注意書きを含める。
- 誇大表現、検索順位保証、キーワードの不自然な詰め込みを避ける。
- 出力はMarkdown本文のみ。最初の行を # タイトル にする。`;
const response = await fetch("https://api.openai.com/v1/responses", {
  method:"POST",
  headers:{"Authorization":`Bearer ${apiKey}`,"Content-Type":"application/json"},
  body:JSON.stringify({model,input:prompt,max_output_tokens:2600})
});
if(!response.ok) throw new Error(`Responses API error ${response.status}: ${await response.text()}`);
const data=await response.json();
const markdown=(data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join("\n").trim();
if(!markdown.startsWith("# ")) throw new Error("AI output must begin with a Markdown H1 title.");

function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function inline(s){return escapeHtml(s).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/\*(.+?)\*/g,"<em>$1</em>");}
function renderMarkdown(src){
  const lines=src.split(/\r?\n/); let out=[],list=false;
  for(const raw of lines){
    const line=raw.trim();
    if(!line){if(list){out.push("</ul>");list=false;} continue;}
    if(line.startsWith("# ")){continue;}
    if(line.startsWith("## ")){if(list){out.push("</ul>");list=false;}out.push(`<h2>${inline(line.slice(3))}</h2>`);continue;}
    if(line.startsWith("### ")){if(list){out.push("</ul>");list=false;}out.push(`<h3>${inline(line.slice(4))}</h3>`);continue;}
    if(/^[-*]\s+/.test(line)){if(!list){out.push("<ul>");list=true;}out.push(`<li>${inline(line.replace(/^[-*]\s+/,""))}</li>`);continue;}
    if(list){out.push("</ul>");list=false;}
    out.push(`<p>${inline(line)}</p>`);
  }
  if(list)out.push("</ul>");
  return out.join("\n");
}
const title=markdown.split(/\r?\n/).find(x=>x.startsWith("# "))?.slice(2).trim() || topic;
const date=new Date().toISOString().slice(0,10);
const hash=crypto.createHash("sha256").update(`${date}-${topic}`).digest("hex").slice(0,8);
const slug=`${date}-${topicId}-${hash}`;
const draftDir=path.join(root,"content","drafts");
const articleDir=path.join(root,"site","blog","articles");
await fs.mkdir(draftDir,{recursive:true});
await fs.mkdir(articleDir,{recursive:true});
const mdPath=path.join(draftDir,`${slug}.md`);
await fs.writeFile(mdPath,`<!-- AI下書き。公開前確認が必要です。 -->\n${markdown}\n`,"utf8");

const body=renderMarkdown(markdown);
const description=markdown.replace(/^# .+\r?\n?/,"").replace(/\s+/g," ").slice(0,115);
const articleHtml=`<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${escapeHtml(description)}"><meta name="robots" content="index,follow">
<title>${escapeHtml(title)}｜水道工事のお役立ち情報｜株式会社 木村水道店</title>
<link rel="stylesheet" href="../../style.css"></head><body>
<header class="site-header"><a class="brand" href="../../index.html"><span class="brand-mark">◆</span><strong>株式会社 木村水道店</strong></a>
<nav class="nav"><a href="../../index.html#services">事業内容</a><a href="../index.html">お役立ち情報</a><a class="nav-cta" href="../../contact.html">お問い合わせ ↗</a></nav></header>
<main><section class="content-hero"><p class="eyebrow">KNOWLEDGE</p><h1>${escapeHtml(title)}</h1><p>水道本管工事・給排水設備工事・配管工事を検討する法人担当者様向けの情報です。</p></section>
<div class="content-wrap"><p class="breadcrumb"><a href="../../index.html">トップ</a>　›　<a href="../index.html">お役立ち情報</a>　›　${escapeHtml(title)}</p>
<p class="article-date">株式会社 木村水道店｜水道工事のお役立ち情報</p><article class="article-body">${body}
<div class="info-panel"><p>※この記事はAIが作成した下書きです。実際の施工可否・工法・手続き・必要書類は、現場条件、設計図書、発注者、自治体・関係機関への確認が必要です。</p></div>
<div class="article-cta"><h2>水道工事のご相談・お見積もり</h2><p>愛知県内の水道本管工事・給排水設備工事・各種配管工事について、工事概要をお聞かせください。</p><a class="phone-cta" href="../../contact.html">お問い合わせはこちら →</a></div></article></div></main>
<footer class="footer"><a class="brand brand-footer" href="../../index.html"><strong>株式会社 木村水道店</strong></a><p>TEL <a href="tel:0586719598">0586-71-9598</a></p><small>© <span class="year">${new Date().getFullYear()}</span> 株式会社 木村水道店.</small></footer>
<script src="../../script.js"></script></body></html>`;
await fs.writeFile(path.join(articleDir,`${slug}.html`),articleHtml,"utf8");

const indexPath=path.join(root,"site","blog","index.html");
let indexHtml=await fs.readFile(indexPath,"utf8");
const marker="<!-- AI_ARTICLES_START -->";
if(!indexHtml.includes(marker)) throw new Error("Blog index insertion marker is missing.");
const card=`<article class="article-card"><span class="article-meta">AI作成・公開前確認済み</span><h2>${escapeHtml(title)}</h2><p>${escapeHtml(description)}…</p><a href="articles/${slug}.html">記事を読む →</a></article>\n`;
indexHtml=indexHtml.replace(marker,marker+"\n"+card);
await fs.writeFile(indexPath,indexHtml,"utf8");

history=[...history.filter(x=>x!==topic),topic].slice(-topics.length);
await fs.writeFile(historyFile,JSON.stringify(history,null,2)+"\n","utf8");
console.log(`Created draft and reviewable page: ${slug}`);
