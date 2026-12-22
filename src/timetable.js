// AI & DS S1 timetable. Rooms are shown to students; subjects are not.

// ESTIMATED period times (India time). Replace with the college's real times,
// then set ESTIMATED to false.
export const ESTIMATED = true;
export const PERIODS = [
  ['09:00', '09:55'], ['09:55', '10:50'], ['11:00', '11:55'], ['11:55', '12:50'],
  ['13:30', '14:25'], ['14:25', '15:20'], ['15:20', '15:55'], ['15:55', '16:30'],
];

const CLASSROOM = 'Room M307';
const AIDS = 'AI & DS faculty room';
const BSH = 'Basic Science & Humanities faculty room';
const MECH = 'Mechanical Engineering faculty room';

// Names must match academic-team.html.
const HOME = {
  'Dr. Cerene Mariam Abraham': AIDS,
  'Ms. Rinu Rose George': AIDS,
  'Mrs. Anjaly Muralidharan': AIDS,
  'Ms. Sneha Sebastian': BSH,
  'Mrs. Sherin Mary Abraham': BSH,
  'Ms. Merlin Joseph': BSH,
  'Mr. Vipin Vijayan': MECH,
  'Ms. Jeeva Jose C': '',
};

const CE = 'Dr. Cerene Mariam Abraham';
const RI = 'Ms. Rinu Rose George';
const SN = 'Ms. Sneha Sebastian';
const SH = 'Mrs. Sherin Mary Abraham';
const ME = 'Ms. Merlin Joseph';
const VI = 'Mr. Vipin Vijayan';
const JE = 'Ms. Jeeva Jose C';

// Periods 1 to 8. null = no class.
const WEEK = {
  Mon: [RI, SN, SH, SH, CE, RI, null, null],
  Tue: [VI, VI, JE, ME, SH, ME, null, null],
  Wed: [RI, RI, SH, CE, JE, RI, null, null],
  Thu: [JE, ME, RI, JE, CE, SH, null, null],
  Fri: [SH, SH, VI, VI, CE, null, null, null],
  Sat: [],
};

const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

export function whereIs(name, date = new Date()) {
  if (!(name in HOME)) return 'Room not added yet';
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).map((part) => [part.type, part.value]));
  if (parts.weekday === 'Sun') return 'Sunday: holiday';

  const day = WEEK[parts.weekday];
  const home = HOME[name] || 'faculty room not added yet';

  if (PERIODS.length !== 8) {
    const taught = day.flatMap((teacher, i) => (teacher === name ? [i + 1] : []));
    return taught.length
      ? `Today: ${CLASSROOM} in period ${taught.join(', ')}. Otherwise: ${home}`
      : `Today: ${home}`;
  }

  const now = Number(parts.hour) * 60 + Number(parts.minute);
  if (now < minutes(PERIODS[0][0]) || now >= minutes(PERIODS[7][1])) return 'Outside college hours';
  const period = PERIODS.findIndex(([start, end]) => now >= minutes(start) && now < minutes(end));
  return `Now${ESTIMATED ? ' (estimated time)' : ''}: ${day[period] === name ? CLASSROOM : home}`;
}
