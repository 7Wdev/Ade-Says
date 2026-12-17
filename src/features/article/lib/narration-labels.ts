/** Visible and accessible controls follow the article language, independent of browser locale. */
export const NARRATION_LABELS = {
  en: {
    language: 'English',
    heading: 'Listen along',
    region: 'Article narration',
    play: 'Play narration',
    pause: 'Pause narration',
    collapse: 'Collapse narration player',
    position: 'Narration position',
    loading: 'Loading narration',
    retry: 'Tap play again.',
  },
  ar: {
    language: 'العربية',
    heading: 'استمع وتابع القراءة',
    region: 'القراءة الصوتية للمقال',
    play: 'تشغيل القراءة الصوتية',
    pause: 'إيقاف القراءة مؤقتًا',
    collapse: 'تصغير مشغّل الصوت',
    position: 'موضع التشغيل',
    loading: 'جارٍ تحميل الصوت',
    retry: 'اضغط على زر التشغيل مرة أخرى.',
  },
} as const;
