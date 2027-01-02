// Supervised nearest-neighbour intent classifier. Its only training data are
// reviewed public questions. It never learns from visitors or loads private files.
import {topics} from './support-topics.js'

const filler=new Set('a an at am are also can d get got have just know last m now open or other s say see t there today try up via will where whose be by can could do does for from give have help how i if in is it me my need of on our please show tell that the this to want we what when where which why with would you your'.split(' '))
function features(text){
  const out=new Map()
  const add=(f,v=1)=>out.set(f,v)
  const words=text.normalize('NFKC').toLowerCase()
    .replace(/\b(?:2\.[02]|3\.0)\s*(?:standard|premium|economic|mobile)?\b/gu,' ')
    .replace(/(?:could you|would you|the other|how do i|i need|i want|what if|help me|tell me|on the website|is there a)\b/g,' ')
    .replace(/(?:請問|我想要|請幫我|為什麼|如何|怎麼|我要|請|哪裡|可以|我的|這個|什麼|我|的|嗎|想|要|找|有|了|能)/gu,' ')
    .match(/[a-z0-9]+|\p{Script=Han}+/gu)||[]
  let prev=''
  for(const w of words){
    if(filler.has(w))continue
    if(/\p{Script=Han}/u.test(w)){
      for(let i=0;i<w.length;i++){
        add(w[i],.46)
        if(i)add(w.slice(i-1,i+1),1.5)
        if(i>1)add(w.slice(i-2,i+1),.55)
      }
    }else{
      const word=w.length>4?w.replace(/ies$/,'y').replace(/s$/,''):w
      add('='+word,1.65)
      if(prev)add(prev+' '+word,1.4)
      if(word.length>3)for(let i=0;i<=word.length-3;i++)add('~'+word.slice(i,i+3),.42)
      prev=word
    }
  }
  return out
}
const samples=topics.flatMap(topic=>topic.examples.map(q=>({topic,vector:features(q)})))
const df=new Map()
for(const {vector} of samples)for(const key of vector.keys())df.set(key,(df.get(key)||0)+1)
function normalize(vector){
  let norm=0
  for(const [key,value] of vector){
    if(!df.has(key)){norm+=value*value*1.6;vector.delete(key);continue}
    const weight=value*(1+Math.log((1+samples.length)/(1+(df.get(key)||0))))
    vector.set(key,weight)
    norm+=weight*weight
  }
  for(const [key,value] of vector)vector.set(key,value/Math.sqrt(norm))
  return vector
}
for(const sample of samples)normalize(sample.vector)
function match(text){
  const query=normalize(features(text))
  // Reject unrelated phrases that happen to share only a few character fragments.
  if(![...query.keys()].some(k=>k.startsWith('=')||/^\p{Script=Han}{2,}$/u.test(k)))return null
  const nearest=samples.map(({topic,vector})=>{
    let similarity=0
    for(const [feature,value] of vector)similarity+=value*(query.get(feature)||0)
    return {topic,similarity}
  }).sort((a,b)=>b.similarity-a.similarity).slice(0,7)
  const votes=new Map()
  for(const {topic,similarity} of nearest)votes.set(topic,(votes.get(topic)||0)+similarity**3)
  const [best,runner]=[...votes].sort((a,b)=>b[1]-a[1])
  if(nearest[0].similarity<.285||runner&&best[1]<runner[1]*1.16)return null
  return best[0]
}
export function guideAnswer(message){
  const chinese=/\p{Script=Han}/u.test(message)
  // Never treat a physical plant request as an instruction to run the simulator.
  const field=/\b(?:emergency|bypass\w*|shock|guard|conveyor|defeat|electrical|motor|injur\w*|fire|smoke|jams?|jammed|stuck (?:roller|panel|machine|line)|remote plc|malfunction\w*|wiring|electrocution|explosion|lockout|interlock)\b|危險|緊急|實機|急停|護蓋|強制|通電|帶電|夾住|捲入|受困|馬達|火災|冒煙|受傷|繞過|卡料|卡住|卡死|卡機|堵塞|異音|漏電|跳電|無法啟動|觸電|故障|接線|連鎖保護/iu.test(message)
  const unrelated=/\b(?:weather|recipe|restaurant|flight|vacation|hotel|job vacancies|forex|cryptocurrency|stock market)\b|天氣|午餐|晚餐|美食|匯率|旅館|請假|休假|股價|徵才/iu.test(message)
  const topic=field||unrelated?null:match(message)
  if(!topic)return {
    key:'unknown',action:'live',answer:chinese
      ? '我可以協助查找網站功能與文件。若涉及現場設備，請依核准的現場程序向合格人員確認。其他問題可選 Live chat 聯絡團隊。'
      : 'I can help find website tools and documents. For work on physical equipment, consult qualified personnel and approved site procedures. For other questions, choose Live chat.'
  }
  return {key:topic.key,action:topic.action,book:topic.book,answer:chinese?topic.zh:topic.en}
}
