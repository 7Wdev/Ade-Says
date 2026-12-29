/** How the notation of the article is read aloud. */
export const NOTATION = {
  0: { en: 'zero', ar: 'صِفر' },
  1: { en: 'one', ar: 'واحد' },
  9: { en: 'nine', ar: 'تِسعة' },
  255: { en: 'two hundred fifty five', ar: 'ميتين وخمسة وخمسين' },
  A: { en: 'the letter A', ar: 'حَرف إيه' },
  F: { en: 'the letter F', ar: 'حَرف إف' },
  '00': { en: 'zero zero', ar: 'صِفر صِفر' },
  FF: { en: 'double F', ar: 'إف إف' },
  '255, 195, 89': { en: 'two hundred fifty five, one hundred ninety five, and eighty nine', ar: 'ميتين وخمسة وخمسين، ميّة وخمسة وتسعين، وتِسعة وثمانين' },
  '255 -> FF': { en: 'two hundred fifty five becomes double F', ar: 'ميتين وخمسة وخمسين بتصير إف إف' },
  '195 -> C3': { en: 'one hundred ninety five becomes C three', ar: 'ميّة وخمسة وتسعين بتصير سي تلاتة' },
  '89 -> 59': { en: 'eighty nine becomes five nine', ar: 'تسعة وثمانين بتصير خمسة تسعة' },
  '#': { en: 'the hash sign', ar: 'إشارة الشُبّاك' },
  '#FFC359': { en: 'hash, double F, C three, five nine', ar: 'شُبّاك، إف إف، سي تلاتة، خمسة تسعة' },
  '#8FC56C': { en: 'hash, eight F, C five, six C', ar: 'شُبّاك، تمانية إف، سي خمسة، ستّة سي' },
  '#F8CC56': { en: 'hash, F eight, double C, five six', ar: 'شُبّاك، إف تمانية، سي سي، خمسة ستّة' },
  '#RRGGBB': { en: 'hash, double R, double G, double B', ar: 'شُبّاك، آر آر، جي جي، بي بي' },
  RGB: { en: 'R G B', ar: 'آر جي بي' },
  byte: { en: 'byte', ar: 'بايت' },
  '4 bytes': { en: 'four bytes', ar: 'أربع بايتات' },
  'pixel.r & 1': { en: 'pixel dot R, bitwise AND one', ar: 'بِكسِل دوت آر، وعملية أند على مستوى البِتّات مع واحد' },
  '2^x': { en: 'two to the power of x', ar: 'اتنين أُسّ إكس' },
  '2^0 = 1': { en: 'two to the power of zero equals one', ar: 'اتنين أُسّ صِفر بساوي واحد' },
  '2^1 = 2': { en: 'two to the power of one equals two', ar: 'اتنين أُسّ واحد بساوي اتنين' },
  '2^7 = 128': { en: 'two to the seventh power equals one hundred twenty eight', ar: 'اتنين أُسّ سبعة بساوي ميّة وتمانية وعشرين' },
  '128, 64, 32, 16': { en: 'one hundred twenty eight, sixty four, thirty two and sixteen', ar: 'ميّة وتمانية وعشرين، أربعة وستين، اتنين وتلاتين، وستّعش' },
  '8, 4, 2, 1': { en: 'eight, four, two and one', ar: 'تمانية، أربعة، اتنين، وواحد' },
  15: { en: 'fifteen', ar: 'خَمَسْطَعَش' },
  '6\\%': { en: 'six percent', ar: 'ستّة بالمِيّة' },
};

export const CODE_WALKTHROUGH = {
  en: 'We step through the pixels four entries at a time. If the red value in the secret image is greater than one hundred twenty seven, the secret bit is one. Otherwise, it’s zero. For red, green and blue, we clear the last bit using bitwise AND with hexadecimal F E, then insert the secret bit using bitwise OR. Alpha stays unchanged.',
  ar: 'بنمرّ عالبكسلات، كل مرّة بنتقدّم أربع خانات. إذا قيمة الأحمر في الصورة السرّية أكبر من ميّة وسبعة وعشرين، بِتّ السِّر بيكون واحد، وإلّا صِفر. لكلّ قناة من الأحمر والأخضر والأزرق، بنصفّر آخِر بِتّ بعمليّة أند مع القيمة السِّتّ عَشَريّة إف إي، وبعدين بنحطّ بِتّ السِّر بعمليّة أور. والشفافيّة بتضلّ زيّ ما هي.',
};

export const POWERS_TABLE = {
  en: 'In the table, from left to right, the exponents run from seven down to zero. The values are one hundred twenty eight, sixty four, thirty two, sixteen, eight, four, two, and one.',
  ar: 'بالجدول، من اليسار لليمين، الأُسُس بتنزل من سبعة لصِفر. القِيَم هي ميّة وتمانية وعشرين، أربعة وستين، اتنين وتلاتين، ستّعش، تمانية، أربعة، اتنين، وواحد.',
};
