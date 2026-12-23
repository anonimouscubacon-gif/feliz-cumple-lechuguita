import cv2, numpy as np, sys
pairs = [('002.3', '001.5'), ('003.4', '003.5'), ('004.8', '004.5'), ('006.3', '007.0'), ('008.5', '008.5'), ('012.0', '011.5'), ('016.0', '015.5'), ('018.2', '018.5')]
rows = []
for q, r in pairs:
    a = cv2.imread(f'qa/s-{q}.png'); b = cv2.imread(f'ref/f_{r.lstrip("0") if False else r}.png')
    if a is None or b is None:
        print('missing', q, r); continue
    a = cv2.resize(a, (300, 650)); b = cv2.resize(b, (366, 650))
    rows.append(np.hstack([b, a]))
half = (len(rows) + 1) // 2
cv2.imwrite('qa/cmpA.png', np.hstack(rows[:half]))
cv2.imwrite('qa/cmpB.png', np.hstack(rows[half:]))

