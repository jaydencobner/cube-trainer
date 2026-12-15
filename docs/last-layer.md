# Two-sided last-layer recognition

The input to the second look is the OLLCP pattern **as seen from the current angle** and a BH name. For example, S 61 at 0° and S 65 at 90° both give S1 and AsC. Keep the oriented corner and edge layout until after combining the two readings. Nicknames are display labels and may repeat.

## Using the engine

Create an engine with `createLastLayer(coll, bh, collPairs)` from `public/trainers/last-layer.js`. Learn ZBLL and its feedback use `readZBLL(view)` to read the stickers without using the stored angle or case ID.

- `show({co,cp,eo,ep})` projects a legal state to the visible stickers. Corner positions run FR, RB, BL, LF. Edge positions run F, R, B, L. Permutations give the home index at each position. A twist is the index of the top colour in the clockwise triple starting with U. An edge flip is 1.
- `readOLLCP({v,top})` uses the eight COLL slots and four top edge markers. It preserves oriented arrays while treating the FR corner as the colour reference.
- `readNear(near,front,right)` takes the UFR triple in U, F, R order and the two edges in top, side order. Its view works with the BH trainer and orientation-specific nickname keys.
- `combine(first,pattern)` recovers the two hidden edges by matching permutation parity. Pass the standard BH name. No back or left edge colour is needed.
- `read(show(state))` runs both steps. The returned ids.oll, ids.ollcp and ids.full are rotation-independent keys for grouping cases. These keys are internal and do not assign algorithm numbers.

Run `node tests/last-layer.cjs` to check all 62,208 legal states with F2L solved. Removing the four colour offsets leaves 15,552 oriented readings. Grouping rotations yields 58 OLL, 332 OLLCP and 3,916 full classes including each skip. The test also checks all 493 existing ZBLL and PLL cases against the engine.
