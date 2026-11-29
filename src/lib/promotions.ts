// Seasonal promotions. Dates are compared as YYYY-MM-DD in Indian time (inclusive).

export const VOUCHER_AMOUNT = 100;
export const VOUCHER_END_DATE = '2027-01-31';
export const FESTIVE_END_DATE = '2027-01-15';

export const toIstDateString = (value: Date | number | string = new Date()) => {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  // en-CA formats as YYYY-MM-DD.
  return new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
};

export const isVoucherActive = (date?: Date | number | string) => toIstDateString(date) <= VOUCHER_END_DATE;

export const isFestiveSeason = (date?: Date | number | string) => toIstDateString(date) <= FESTIVE_END_DATE;

// Christmas until Dec 25, New Year after that.
export const getFestiveGreeting = (date?: Date | number | string) => {
  const day = toIstDateString(date);
  const [year, month, dayOfMonth] = day.split('-').map(Number);
  const newYear = month === 1 ? year : year + 1;
  const isChristmasPhase = month !== 1 && (month < 12 || dayOfMonth <= 25);

  return {
    title: isChristmasPhase ? 'Merry Christmas & Happy New Year!' : `Happy New Year ${newYear}!`,
    line: isChristmasPhase
      ? `Wishing you joy, love and sparkle this Christmas and a wonderful ${newYear}.`
      : `May ${newYear} bring you happiness, prosperity and beautiful new beginnings.`,
    emoji: isChristmasPhase ? '🎄' : '🎉',
  };
};

// Inline script for <head>: adds the festive theme class before first paint.
export const festiveThemeScript = `(function(){try{var d=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});if(d<='${FESTIVE_END_DATE}'){document.documentElement.classList.add('theme-festive');}}catch(e){}})();`;
