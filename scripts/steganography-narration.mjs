import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Spoken forms for this particular article. Unknown notation must be reviewed before recording. */
const phrases = {
  '0':['zero','صِفر'], '1':['one','واحد'], '9':['nine','تِسعة'], '255':['two hundred fifty five','ميتين وخمسة وخمسين'],
  'A':['the letter A','حَرف إيه'], 'F':['the letter F','حَرف إف'], '00':['zero zero','صِفر صِفر'], 'FF':['double F','إف إف'],
  '255, 195, 89':['two hundred fifty five, one hundred ninety five, and eighty nine','ميتين وخمسة وخمسين، ميّة وخمسة وتسعين، وتِسعة وثمانين'],
  '255 -> FF':['two hundred fifty five becomes double F','ميتين وخمسة وخمسين بتصير إف إف'],
  '195 -> C3':['one hundred ninety five becomes C three','ميّة وخمسة وتسعين بتصير سي تلاتة'],
  '89 -> 59':['eighty nine becomes five nine','تسعة وثمانين بتصير خمسة تسعة'],
  '#':['the hash sign','إشارة الشُبّاك'], '#FFC359':['hash, double F, C three, five nine','شُبّاك، إف إف، سي تلاتة، خمسة تسعة'],
  '#8FC56C':['hash, eight F, C five, six C','شُبّاك، تمانية إف، سي خمسة، ستّة سي'],
  '#F8CC56':['hash, F eight, double C, five six','شُبّاك، إف تمانية، سي سي، خمسة ستّة'],
  '#RRGGBB':['hash, double R, double G, double B','شُبّاك، آر آر، جي جي، بي بي'],
  RGB:['R G B','آر جي بي'],byte:['byte','بايت'],'4 bytes':['four bytes','أربع بايتات'],
  'pixel.r & 1':['pixel dot R, bitwise AND one','بِكسِل دوت آر، وعملية أند على مستوى البِتّات مع واحد'],
  '2^x':['two to the power of x','اتنين أُسّ إكس'],
  '2^0 = 1':['two to the power of zero equals one','اتنين أُسّ صِفر بساوي واحد'],
  '2^1 = 2':['two to the power of one equals two','اتنين أُسّ واحد بساوي اتنين'],
  '2^7 = 128':['two to the seventh power equals one hundred twenty eight','اتنين أُسّ سبعة بساوي ميّة وتمانية وعشرين'],
  '128, 64, 32, 16':['one hundred twenty eight, sixty four, thirty two and sixteen','ميّة وتمانية وعشرين، أربعة وستين، اتنين وتلاتين، وستّعش'],
  '8, 4, 2, 1':['eight, four, two and one','تمانية، أربعة، اتنين، وواحد'],
  '15':['fifteen','خَمَسْطَعَش'],'6\\%':['six percent','ستّة بالمِيّة'],
};

const post = readFileSync('src/content/posts/02-steganography/index.md','utf8').replaceAll('\r','');
const sections = post.replace(/^---\n[^]*?\n---\n/,'').split('===AR===');
const destination = 'narration/02-steganography';
mkdirSync(destination,{recursive:true});
for (const [i,body] of sections.entries()) {
  const lang = i ? 'ar' : 'en';
  const title = post.match(i ? /^titleAr: (.+)$/m : /^title: (.+)$/m)[1];
  const speak = key => {
    if (!Object.hasOwn(phrases,key)) throw new Error('Review ' + key);
    return phrases[key][i];
  };
  const prose = body.replace(/\x60{3}html-live[^]*?\x60{3}/g,'')
    .replace(/\x60{3}js[^]*?\x60{3}/g, i
      ? 'بنمرّ عالبكسلات، كل مرّة بنتقدّم أربع خانات. إذا قيمة الأحمر في الصورة السرّية أكبر من ميّة وسبعة وعشرين، بِتّ السِّر بيكون واحد، وإلّا صِفر. لكلّ قناة من الأحمر والأخضر والأزرق، بنصفّر آخِر بِتّ بعمليّة أند مع القيمة السِّتّ عَشَريّة إف إي، وبعدين بنحطّ بِتّ السِّر بعمليّة أور. والشفافيّة بتضلّ زيّ ما هي.'
      : 'We step through the pixels four entries at a time. If the red value in the secret image is greater than one hundred twenty seven, the secret bit is one. Otherwise, it’s zero. For red, green and blue, we clear the last bit using bitwise AND with hexadecimal F E, then insert the secret bit using bitwise OR. Alpha stays unchanged.')
    .replace(/\$\$[^]*?\$\$/g, i
      ? 'بالجدول، من اليسار لليمين، الأُسُس بتنزل من سبعة لصِفر. القِيَم هي ميّة وتمانية وعشرين، أربعة وستين، اتنين وتلاتين، ستّعش، تمانية، أربعة، اتنين، وواحد.'
      : 'In the table, from left to right, the exponents run from seven down to zero. The values are one hundred twenty eight, sixty four, thirty two, sixteen, eight, four, two, and one.')
    .replace(/!\[.*?\]\(.*?\)|<div class="stego-photo-pair"[^]*?<\/div>|<\/?(?:span|bdi)[^>]*>|\*/g,'')
    .replace(/\x60([^\x60]+)\x60|\$([^$]+)\$/g,(_,code,math)=>speak(code??math))
    .replace(/RGB/g,speak('RGB')).replace(/on\/off/g,i?'تشغيل أو إيقاف':'on or off')
    .replace(/World War II/g,'World War Two').replace(/هاذ الون/g,'هاد اللّون')
    .replace(/^#+ (.+)$/gm,(_,line)=>line + (/[.!?؟]$/.test(line)?'':'.'))
    .replace(/^- /gm,'').replace(/\n{3,}/g,'\n\n').trim();
  if (/[<$\x60\\^#&]/.test(prose)) throw new Error('Unprocessed markup in '+lang + prose.match(/.{0,35}[<$\x60\\^#&].{0,35}/g));
  const parts = (title+'\n\n'+prose).split(/(?=^Pixels and Hex|^البكسلات والـ|^The Trick: Merge|^الخدعة: دمج)/m);
  if (parts.length!==3) throw new Error('Review section headings');
  parts.forEach((part,index)=>{
    const name = lang+'-'+(index+1)+'.txt';
    writeFileSync(join(destination,name),part.trim()+'\n');
    console.log(name,part.length,part.split(/\s+/).length,part.slice(0,42));
  });
}


