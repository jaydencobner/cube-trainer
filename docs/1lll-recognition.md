# Two-sided 1LLL recognition

Use the top, front and right faces with F2L solved. In **Advanced last layer → 1LLL → Learn → Deduce**, pick a starting angle. Try to name the opposite pattern before revealing the other three.

## The two looks

1. **Read OLLCP and keep the angle.** Identify OLL, including all four edge orientations. Read the COLL pairs for this corner orientation. Translate the result to the relative corner order in this view. It describes where the headlights would be if the corners were untwisted in place. Keep the orientation pattern for the final answer.
2. **Read BH.** Use the front and right edges and the corner between them. A flipped edge exposes its non-top colour on top. When the corner twists, follow its two reference colours. Compare front first, right second. C means matching, O opposite and A adjacent. Read straight unless both are A. Then compare across. Two matches across give AsA. Otherwise use the crossed readings with x.

Together those two looks identify the full case. Predicting the other views is a study aid. You can finish recognition without inspecting the back or left edge colours.

### When corner comparisons tie

Use the pink first and second looks in the trainer. These comparisons are separate from the BH comparisons. Keep their order. Only AA can need a tie-break.

| Corner orientation | Extra pair for AA |
|---|---|
| Sune, Antisune, T, U, L | Compare the two stickers that were not shared between looks. |
| Pi | Compare the nearest and farthest top corners. |
| H | If the front face shows two top-colour stickers, compare the top corners along the right. Otherwise compare along the front. |
| Oriented | AA cannot occur. Read the two side pairs directly. |

For oriented corners, front/right CC gives solved and OO gives diagonal. AC and AO put headlights on the right and left respectively. CA and OA put them on the front and back. With twisted corners use the six-row table for the current angle in Deduce. A reading such as AAC means two adjacent pairs followed by a match.

### Why keep the angle?

S 61 at 0° and S 65 at 90° both show S1 and AsC. The angle of the oriented Sune corner distinguishes them. Keeping the orientations and the permutation aligned is essential. An OLL name and a PLL name by themselves discard that alignment.

## The 22 cycles

Each row describes one permutation when all pieces are untwisted and unflipped in place. The labels use this trainer's PLL convention. Skip means the permutation is solved. Orientation can still be unsolved.

Find your **relative CP and BH together** anywhere in a row. Move one column right to view the old right and back as your new front and right. Wrap after the last column. Two columns away is the opposite BH. One column left gives the remaining view. A change of top colour, corner twist or edge flip leaves the cycle intact if the relative permutations stay fixed. The physical sticker positions and your orientation-specific nicknames can change.

| Underlying PLL | Start | +90° | Opposite | +270° |
|---|---|---|---|---|
| Skip | Solved CsC | Solved CsC | Solved CsC | Solved CsC |
| Z | Solved AsA | Solved OxO | Solved AsA | Solved OxO |
| H | Solved OsO | Solved OsO | Solved OsO | Solved OsO |
| Ua | Solved CsA | Solved CxO | Solved AsO | Solved OsC |
| Ub | Solved AsC | Solved CsO | Solved OsA | Solved OxC |
| V | diag CsC | diag OsA | diag AsA | diag AsO |
| Y | diag OsO | diag CsA | diag OxO | diag AsC |
| Na | diag CsO | diag CsO | diag CsO | diag CsO |
| Nb | diag OsC | diag OsC | diag OsC | diag OsC |
| E | diag CxO | diag OxC | diag CxO | diag OxC |
| Ja | HoF CsC | HoL AsC | HoB OsC | HoR AsC |
| Rb | HoF AsA | HoL OsA | HoB CxO | HoR CsA |
| Gb | HoF OsO | HoL AsO | HoB CsO | HoR AsO |
| Ga | HoF OxO | HoL CsA | HoB OxC | HoR OsA |
| Jb | HoF CsA | HoL CsO | HoB CsA | HoR CsC |
| Ra | HoF AsC | HoL OxC | HoB AsO | HoR AsA |
| F | HoF CsO | HoL AsA | HoB AsA | HoR OsC |
| T | HoF OsC | HoL OxO | HoB OxO | HoR CsO |
| Gc | HoF AsO | HoL CxO | HoB AsC | HoR OxO |
| Gd | HoF OsA | HoL OsC | HoB OsA | HoR OsO |
| Aa | HoF CxO | HoL CsC | HoB OsO | HoR CxO |
| Ab | HoF OxC | HoL OsO | HoB CsC | HoR OxC |

### Start with the short rules

- **Solved CP.** CsC and OsO stay fixed. AsA and OxO alternate. For the U patterns, learn four opposite pairs. CsA ↔ AsO, AsC ↔ OsA, CsO ↔ OxC and OsC ↔ CxO.
- **Diagonal CP.** CsO and OsC stay fixed. CxO and OxC alternate. For V and Y take the opposite entry in the row.
- **Headlights.** Follow front → left → back → right. Learn the front/back pair and left/right pair for each row. For example, HoF + OsC gives HoB + OxO opposite. That is the T permutation even if the visible corners are twisted.

## Deriving the answer without the table

Label the two near-corner reference colours 0 (front) and 1 (right). Label their respective opposites 2 and 3. Each corner has two non-top colours. Read them in the same cyclic order as at the near corner. Its first colour identifies the corner. The corner order runs front-right, back-right, back-left, front-left.

| CP | Order | Reverse for CP? |
|---|---|---|
| Solved | 0123 | No |
| Diagonal | 0321 | Yes |
| HoF | 0213 | Yes |
| HoR | 0132 | Yes |
| HoB | 0231 | No |
| HoL | 0312 | No |

| BH | CsC | AsA | OsO | OxO | CsA | AsC | CsO | OsC | AsO | OsA | CxO | OxC |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Front, right | 01 | 10 | 23 | 32 | 02 | 31 | 03 | 21 | 13 | 20 | 12 | 30 |

Put the unused two colours in ascending order for back and left. Reverse once for each true statement. Two reversals cancel.

1. The front edge number is greater than the right.
2. The edge numbers are opposite colours (difference of two).
3. CP is diagonal, HoF or HoR.

The reason is permutation parity. For ascending front and right, putting the two unused colours in ascending order makes an even permutation except for 02 and 13. Reversing the visible order toggles parity. The edge permutation must have the same parity as the corners, so the hidden pair has only one legal order.

For each new view, take the two edges there and subtract the new near corner's number from each. Add four to a negative result. Read the resulting pair in the BH table.

**Worked example.** S1 with solved relative CP and AsC gives 31. The unused colours are 02. Descending and opposite give two reversals, so back and left stay 02. The far corner in 0123 is 2. Subtracting 2 from 02 gives 20, which is OsA. The full sequence is AsC → CsO → OsA → OxC. It also works with a different OLL if the starting CP and BH are unchanged.

## Coverage

27 corner twists × 8 edge orientations × 6 relative corner orders × 12 BH patterns gives 15,552 angle-specific readings, including solved. Four colour offsets give 62,208 legal states. Accounting for rotations and excluding solved gives 3,915 distinct 1LLL cases. Run `npm test` to check the corner readings, predicted edge orders, rotations and rendered views.
