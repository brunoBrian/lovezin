// Wax disc: a fixed ring of 36 points around (50,50) with a gentle radial
// wobble, joined by quadratic curves through the edge midpoints so the edge
// stays smooth. It looks hand-pressed but renders identically every time.
//
// This is a literal (not computed at module load) so server and client can
// never disagree on float rounding. Generated once with:
//   n = 36; for i in 0..n: a = i/n * 2π;
//   r = 47 + 1.1 sin(3a + 0.6) + 0.6 sin(7a + 1.9) + 0.3 cos(11a);
//   point = (50 + r cos a, 50 + r sin a); path = M mid(0) then Q point(i) mid(i)
//   for i in 1..n, then Z (mid = midpoint of point(i), point(i+1), toFixed(2)).
export const DISC_PATH =
  "M97.83 54.16Q97.17 58.32 95.81 62.25Q94.45 66.18 92.91 70.03Q91.37 73.89 89.00 77.31Q86.63 80.74 83.49 83.45Q80.35 86.17 76.84 88.28Q73.32 90.40 69.47 91.66Q65.63 92.93 61.73 93.70Q57.84 94.47 53.92 95.38Q50.00 96.29 45.88 96.49Q41.77 96.69 37.83 95.48Q33.89 94.27 30.19 92.49Q26.49 90.72 22.89 88.65Q19.30 86.59 16.21 83.76Q13.12 80.94 10.68 77.53Q8.23 74.12 6.55 70.27Q4.88 66.42 4.47 62.26Q4.07 58.10 4.28 54.05Q4.49 50.00 4.55 46.00Q4.60 42.00 5.36 38.01Q6.12 34.03 8.04 30.46Q9.97 26.89 12.29 23.60Q14.62 20.31 17.27 17.24Q19.93 14.16 23.12 11.57Q26.32 8.99 29.90 6.80Q33.48 4.60 37.50 3.25Q41.52 1.90 45.76 2.09Q50.00 2.29 54.05 3.20Q58.09 4.11 62.06 5.02Q66.04 5.94 69.76 7.62Q73.49 9.31 76.61 11.95Q79.72 14.58 82.43 17.55Q85.13 20.52 87.38 23.82Q89.63 27.12 91.42 30.70Q93.21 34.27 94.92 38.02Q96.64 41.78 97.56 45.89Q98.49 50.00 97.83 54.16Z";

// The glyph is centered in its 0..100 box; 0.46 scale around the disc center.
export const LETTER_SCALE = 0.46;
export const LETTER_TRANSFORM = `translate(${50 - 50 * LETTER_SCALE} ${50 - 50 * LETTER_SCALE}) scale(${LETTER_SCALE})`;
