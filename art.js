const drawings = {
  Dish: '<ellipse cx="32" cy="49" rx="27" ry="10" fill="#b46ab3"/><path d="M5 35v12c0 15 54 15 54 0V35" fill="#77d7dc"/><ellipse cx="32" cy="35" rx="27" ry="12" fill="#b4fcf3"/><path d="M10 37Q25 22 54 36Q37 52 10 37Z" fill="#fa7095"/><circle cx="26" cy="28" r="12" fill="#abed57"/><circle cx="44" cy="12" r="6" fill="#8ae25b"/><circle cx="13" cy="9" r="3" fill="#ffbb3d"/><path d="M22 26v2m8-2v2" stroke-width="4"/><path stroke="white" d="M12 47l5 2"/>',
  Fire: '<path fill="#ff592c" d="M28 3C45 12 48 25 46 30L53 21C72 59 28 70 14 51Q3 38 17 23L20 32Q31 21 28 3Z"/><path fill="#ffd53e" stroke="none" d="M34 24Q51 45 39 55Q18 61 22 41L27 44Z"/>',
  Storm:
    '<path fill="#a497ec" d="M16 39C-1 35 5 15 18 18C22 0 46 3 47 19C64 18 65 40 48 40Z"/><path fill="#ffdb38" d="M30 24L16 45H29L24 61L49 34H36L43 24Z"/>',
  Rain: '<path fill="#edfaff" d="M16 35C-1 30 5 13 18 16C22 -1 46 2 47 18C64 17 65 36 48 36Z"/><path fill="#32baff" d="M19 41Q6 50 14 54Q22 57 19 41ZM37 43Q23 56 32 59Q41 61 37 43ZM52 40Q40 49 47 53Q55 56 52 40Z"/>',
  Bless:
    '<path fill="#f05b75" d="M32 56Q-4 33 8 19Q19 6 32 22Q46 5 56 20Q67 34 32 56Z"/><path fill="#ffdf4a" d="M48 2Q49 15 61 16Q50 19 48 30Q44 18 35 16Q46 13 48 2Z"/><path stroke="white" d="M15 29Q14 23 20 22"/>',
  Spawn:
    '<path fill="#55c985" d="M8 55Q6 35 25 35Q45 35 44 55Z"/><circle fill="#ffbd83" cx="25" cy="25" r="14"/><path fill="#a96234" d="M9 25Q5 6 21 7Q37 1 41 22Q27 23 22 15Q18 23 9 25Z"/><path d="M20 26v2m10-2v2"/><path fill="#b1ee46" d="M44 30H53V39H62V48H53V57H44V48H35V39H44Z"/>',
  Whisper:
    '<path fill="#c2a2ff" d="M16 44C-9 30 9 8 31 8C65 8 71 44 39 47L21 58L23 46Z"/><path stroke="#fff" stroke-width="6" d="M19 28h1m11 0h1m11 0h1"/>',
}
export const powers = Object.keys(drawings).slice(1)
export const art = (k) =>
  '<svg viewBox="0 0 64 64" stroke="#492e32" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" fill="none">' +
  drawings[k] +
  '</svg>'
