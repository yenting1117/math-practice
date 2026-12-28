// ==================== TAIWAN 108 CURRICULUM MATH ENGINE (G1 - G6) ====================
// Pure static client-side generator & strict grader aligned with Taiwan 108 課綱
// Supports: number, remainder, fraction (strict simplest form!), ratio (strict simplest!),
//           vertical (直式挖空蟲食算), pair (雙格填空)

(function() {
    // ==================== MATH HELPERS ====================
    function randInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function pick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    function gcd(a, b) {
        a = Math.abs(Math.round(a));
        b = Math.abs(Math.round(b));
        while (b !== 0) {
            const t = b;
            b = a % b;
            a = t;
        }
        return a || 1;
    }

    function lcm(a, b) {
        return Math.abs(a * b) / gcd(a, b);
    }

    function reduceFrac(num, den) {
        if (den < 0) { num = -num; den = -den; }
        if (num === 0) return { num: 0, den: 1 };
        const g = gcd(num, den);
        return { num: num / g, den: den / g };
    }

    function roundDec(val, places = 6) {
        return Number(val.toFixed(places));
    }

    function fmtDec(val) {
        return String(roundDec(val, 6));
    }

    // Inline HTML stacked fraction for crisp elementary textbook look
    function fracHtml(num, den, whole = 0) {
        const w = whole > 0 ? `<span class="math-whole">${whole}</span>` : "";
        return `<span class="math-frac-wrap">${w}<span class="math-frac"><span class="math-num">${num}</span><span class="math-den">${den}</span></span></span>`;
    }

    function fracText(num, den) {
        const r = reduceFrac(num, den);
        if (r.den === 1) return `${r.num}`;
        if (r.num > r.den) {
            const w = Math.floor(r.num / r.den);
            const rem = r.num % r.den;
            return `${w} 又 ${rem}/${r.den}（或 ${r.num}/${r.den}）`;
        }
        return `${r.num}/${r.den}`;
    }

    function blankBoxHtml() {
        return `<span class="inline-flex items-center justify-center w-9 h-9 mx-1 rounded-lg border-2 border-dashed border-brand-500 bg-brand-50 text-brand-700 font-black align-middle">□</span>`;
    }

    // Helper: Build a Vertical Fill-in-the-Blank (直式蟲食算) question!
    // op: '+' | '-' | '×'
    function makeVerticalBlank(op, a, b, blankCount = 2) {
        let res;
        if (op === "+") res = a + b;
        else if (op === "-") res = a - b;
        else res = a * b;

        const topStr = String(a);
        const botStr = String(b);
        const resStr = String(res);

        // Candidate positions (avoid leading digit if single-digit, pick digits from top/bottom/result)
        const candidates = [];
        for (let i = 0; i < topStr.length; i++) candidates.push({ row: "top", idx: i, digit: topStr[i] });
        for (let i = 0; i < botStr.length; i++) candidates.push({ row: "bottom", idx: i, digit: botStr[i] });
        for (let i = 0; i < resStr.length; i++) candidates.push({ row: "result", idx: i, digit: resStr[i] });

        // Ensure unique solvability for + and -: never blank two digits in the SAME column!
        // Measure column from the right (0 = ones, 1 = tens, ...)
        const chosen = [];
        const usedCols = new Set();
        const shuffled = candidates.sort(() => Math.random() - 0.5);
        for (const c of shuffled) {
            if (chosen.length >= blankCount) break;
            const len = c.row === "top" ? topStr.length : (c.row === "bottom" ? botStr.length : resStr.length);
            const colFromRight = len - 1 - c.idx;
            // For multiplication, only blank digits in top or result (not both in bottom) so it stays uniquely solvable
            if (op === "×" && c.row === "bottom") continue;
            if (usedCols.has(colFromRight)) continue;
            // Avoid blanking two adjacent columns that could create ambiguity in multiplication
            if (op === "×" && chosen.some(x => x.row === "top") && c.row === "top") continue;
            usedCols.add(colFromRight);
            chosen.push(c);
        }
        if (chosen.length === 0) {
            chosen.push({ row: "top", idx: topStr.length - 1, digit: topStr[topStr.length - 1] });
        }

        // Sort chosen blanks top->bottom, left->right for logical tab order
        const rowOrder = { top: 0, bottom: 1, result: 2 };
        chosen.sort((x, y) => rowOrder[x.row] - rowOrder[y.row] || x.idx - y.idx);

        return {
            key: `vert:${op}:${a}:${b}:${chosen.map(c => `${c.row}${c.idx}`).join(",")}`,
            promptHtml: `請推算出直式空格裡的數字：`,
            promptNote: `直式挖空（每格填 1 個數字 0～9）`,
            inputType: "vertical",
            vertical: {
                op,
                top: topStr,
                bottom: botStr,
                result: resStr,
                blanks: chosen
            },
            answerDisplay: `${a} ${op} ${b} = ${res}（空格依序為：${chosen.map(c => c.digit).join("、")}）`,
            explain: `完整直式為 ${a} ${op} ${b} = ${res}`
        };
    }

    // ==================== CURRICULUM CATALOG (G1 - G6) ====================
    const GRADES = [
        {
            id: "g1",
            shortName: "一年級",
            title: "一年級・數感與 20 以內加減",
            badge: "G1",
            color: "emerald",
            units: [
                {
                    id: "g1-u1",
                    code: "1-1",
                    title: "10 以內加減法",
                    desc: "熟悉 10 以內的合成與分解，打好心算速度。",
                    basicDesc: "10 以內標準加法與減法",
                    advDesc: "10 以內加減挖空填空（□）",
                    generate(stage) {
                        const isAdd = Math.random() < 0.55;
                        if (stage === "basic") {
                            if (isAdd) {
                                const a = randInt(1, 9), b = randInt(1, 10 - a);
                                return { key: `g1u1b:+:${a}:${b}`, promptHtml: `${a} + ${b} =`, inputType: "number", answer: a + b, answerDisplay: `${a + b}` };
                            } else {
                                const a = randInt(2, 10), b = randInt(1, a - 1);
                                return { key: `g1u1b:-:${a}:${b}`, promptHtml: `${a} − ${b} =`, inputType: "number", answer: a - b, answerDisplay: `${a - b}` };
                            }
                        } else {
                            if (isAdd) {
                                const a = randInt(1, 8), b = randInt(1, 10 - a), s = a + b;
                                const hideFirst = Math.random() < 0.5;
                                return {
                                    key: `g1u1a:+:${a}:${b}:${hideFirst}`,
                                    promptHtml: hideFirst ? `${blankBoxHtml()} + ${b} = ${s}` : `${a} + ${blankBoxHtml()} = ${s}`,
                                    promptNote: "算出 □ 裡應該填多少",
                                    inputType: "number",
                                    answer: hideFirst ? a : b,
                                    answerDisplay: `${hideFirst ? a : b}`,
                                    explain: `因為 ${a} + ${b} = ${s}`
                                };
                            } else {
                                const a = randInt(3, 10), b = randInt(1, a - 1), d = a - b;
                                const hideFirst = Math.random() < 0.5;
                                return {
                                    key: `g1u1a:-:${a}:${b}:${hideFirst}`,
                                    promptHtml: hideFirst ? `${blankBoxHtml()} − ${b} = ${d}` : `${a} − ${blankBoxHtml()} = ${d}`,
                                    promptNote: "算出 □ 裡應該填多少",
                                    inputType: "number",
                                    answer: hideFirst ? a : b,
                                    answerDisplay: `${hideFirst ? a : b}`,
                                    explain: `因為 ${a} − ${b} = ${d}`
                                };
                            }
                        }
                    }
                },
                {
                    id: "g1-u2",
                    code: "1-2",
                    title: "20 以內進位加法",
                    desc: "小一上最重要核心：湊十法熟練 11～18 的進位加法。",
                    basicDesc: "一位數進位加法（和 11～18）",
                    advDesc: "進位加法挖空逆推（□ + 7 = 15）",
                    generate(stage) {
                        const a = randInt(2, 9);
                        const b = randInt(11 - a, 9);
                        const s = a + b;
                        if (stage === "basic") {
                            return { key: `g1u2b:${a}:${b}`, promptHtml: `${a} + ${b} =`, inputType: "number", answer: s, answerDisplay: `${s}` };
                        }
                        const hideFirst = Math.random() < 0.5;
                        return {
                            key: `g1u2a:${a}:${b}:${hideFirst}`,
                            promptHtml: hideFirst ? `${blankBoxHtml()} + ${b} = ${s}` : `${a} + ${blankBoxHtml()} = ${s}`,
                            promptNote: "算出 □ 裡的數字",
                            inputType: "number",
                            answer: hideFirst ? a : b,
                            answerDisplay: `${hideFirst ? a : b}`,
                            explain: `${s} − ${hideFirst ? b : a} = ${hideFirst ? a : b}`
                        };
                    }
                },
                {
                    id: "g1-u3",
                    code: "1-3",
                    title: "20 以內退位減法",
                    desc: "小一下最常錯重點：熟練破十法與想加算減。",
                    basicDesc: "十幾減一位數（退位減法）",
                    advDesc: "退位減法挖空逆推（15 − □ = 8）",
                    generate(stage) {
                        const a = randInt(11, 18);
                        const ones = a - 10;
                        const b = randInt(ones + 1, 9);
                        const d = a - b;
                        if (stage === "basic") {
                            return { key: `g1u3b:${a}:${b}`, promptHtml: `${a} − ${b} =`, inputType: "number", answer: d, answerDisplay: `${d}` };
                        }
                        const hideFirst = Math.random() < 0.45;
                        return {
                            key: `g1u3a:${a}:${b}:${hideFirst}`,
                            promptHtml: hideFirst ? `${blankBoxHtml()} − ${b} = ${d}` : `${a} − ${blankBoxHtml()} = ${d}`,
                            promptNote: "算出 □ 裡的數字",
                            inputType: "number",
                            answer: hideFirst ? a : b,
                            answerDisplay: `${hideFirst ? a : b}`,
                            explain: `因為 ${a} − ${b} = ${d}`
                        };
                    }
                },
                {
                    id: "g1-u4",
                    code: "1-4",
                    title: "兩位數加減（不進退位）",
                    desc: "認識十位與個位對齊，練習兩位數不進退位加減。",
                    basicDesc: "兩位數 ± 一位數／兩位數（不進退位）",
                    advDesc: "兩位數加減挖空填空",
                    generate(stage) {
                        const isAdd = Math.random() < 0.5;
                        let a, b, ans;
                        if (isAdd) {
                            const t1 = randInt(1, 7), o1 = randInt(1, 7);
                            const t2 = Math.random() < 0.35 ? 0 : randInt(1, 9 - t1);
                            const o2 = randInt(1, 9 - o1);
                            a = t1 * 10 + o1; b = t2 * 10 + o2; ans = a + b;
                        } else {
                            const t1 = randInt(2, 9), o1 = randInt(2, 9);
                            const t2 = Math.random() < 0.35 ? 0 : randInt(1, t1 - 1);
                            const o2 = randInt(1, o1 - 1);
                            a = t1 * 10 + o1; b = t2 * 10 + o2; ans = a - b;
                        }
                        const op = isAdd ? "+" : "−";
                        if (stage === "basic") {
                            return { key: `g1u4b:${op}:${a}:${b}`, promptHtml: `${a} ${op} ${b} =`, inputType: "number", answer: ans, answerDisplay: `${ans}` };
                        }
                        if (Math.random() < 0.5) {
                            return makeVerticalBlank(isAdd ? "+" : "-", a, b, 1);
                        }
                        return {
                            key: `g1u4a:${op}:${a}:${b}`,
                            promptHtml: `${a} ${op} ${blankBoxHtml()} = ${ans}`,
                            promptNote: "算出 □ 裡的數字",
                            inputType: "number",
                            answer: b,
                            answerDisplay: `${b}`,
                            explain: `${a} ${op} ${b} = ${ans}`
                        };
                    }
                },
                {
                    id: "g1-u5",
                    code: "1-5",
                    title: "加減兩步驟計算",
                    desc: "連加、連減與加減混合，培養由左而右計算習慣。",
                    basicDesc: "20 以內連加、連減、加減混合",
                    advDesc: "兩步驟算式挖空逆推",
                    generate(stage) {
                        const mode = randInt(0, 2);
                        let a, b, c, ans, expr;
                        if (mode === 0) { // a + b + c
                            a = randInt(2, 8); b = randInt(2, 7); c = randInt(2, 6);
                            ans = a + b + c; expr = `${a} + ${b} + ${c}`;
                        } else if (mode === 1) { // a - b - c
                            a = randInt(12, 20); b = randInt(2, 7); c = randInt(1, a - b - 1);
                            ans = a - b - c; expr = `${a} − ${b} − ${c}`;
                        } else { // a + b - c
                            a = randInt(5, 12); b = randInt(3, 8); c = randInt(2, Math.min(9, a + b - 1));
                            ans = a + b - c; expr = `${a} + ${b} − ${c}`;
                        }
                        if (stage === "basic") {
                            return { key: `g1u5b:${expr}`, promptHtml: `${expr} =`, inputType: "number", answer: ans, answerDisplay: `${ans}` };
                        }
                        const advExpr = mode === 0 ? `${a} + ${b} + ${blankBoxHtml()} = ${ans}`
                            : mode === 1 ? `${a} − ${b} − ${blankBoxHtml()} = ${ans}`
                            : `${a} + ${b} − ${blankBoxHtml()} = ${ans}`;
                        return {
                            key: `g1u5a:${expr}`,
                            promptHtml: advExpr,
                            promptNote: "先算前面兩個數，再推算 □",
                            inputType: "number",
                            answer: c,
                            answerDisplay: `${c}`,
                            explain: `${expr} = ${ans}`
                        };
                    }
                }
            ]
        },
        {
            id: "g2",
            shortName: "二年級",
            title: "二年級・直式加減與九九乘法",
            badge: "G2",
            color: "teal",
            units: [
                {
                    id: "g2-u1",
                    code: "2-1",
                    title: "兩位數進位加法",
                    desc: "熟練個位滿十進一的兩位數直式加法。",
                    basicDesc: "兩位數進位加法",
                    advDesc: "直式加法挖空（蟲食算）",
                    generate(stage) {
                        const o1 = randInt(3, 9), o2 = randInt(10 - o1, 9);
                        const t1 = randInt(1, 7), t2 = randInt(1, 8 - t1);
                        const a = t1 * 10 + o1, b = t2 * 10 + o2;
                        if (stage === "basic") {
                            return { key: `g2u1b:${a}:${b}`, promptHtml: `${a} + ${b} =`, inputType: "number", answer: a + b, answerDisplay: `${a + b}` };
                        }
                        return makeVerticalBlank("+", a, b, 2);
                    }
                },
                {
                    id: "g2-u2",
                    code: "2-2",
                    title: "兩位數退位減法",
                    desc: "熟練個位不夠減、向十位借一的兩位數直式減法。",
                    basicDesc: "兩位數退位減法",
                    advDesc: "直式減法挖空（蟲食算）",
                    generate(stage) {
                        const o1 = randInt(0, 7), o2 = randInt(o1 + 1, 9);
                        const t2 = randInt(1, 7), t1 = randInt(t2 + 1, 9);
                        const a = t1 * 10 + o1, b = t2 * 10 + o2;
                        if (stage === "basic") {
                            return { key: `g2u2b:${a}:${b}`, promptHtml: `${a} − ${b} =`, inputType: "number", answer: a - b, answerDisplay: `${a - b}` };
                        }
                        return makeVerticalBlank("-", a, b, 2);
                    }
                },
                {
                    id: "g2-u3",
                    code: "2-3",
                    title: "三位數加減法",
                    desc: "進階到百位數的直式加減（含進位與退位）。",
                    basicDesc: "三位數直式加減計算",
                    advDesc: "三位數直式挖空（蟲食算）",
                    generate(stage) {
                        const isAdd = Math.random() < 0.5;
                        let a, b;
                        if (isAdd) {
                            a = randInt(125, 689); b = randInt(115, 999 - a);
                        } else {
                            a = randInt(320, 985); b = randInt(115, a - 45);
                        }
                        const op = isAdd ? "+" : "−";
                        if (stage === "basic") {
                            const ans = isAdd ? a + b : a - b;
                            return { key: `g2u3b:${op}:${a}:${b}`, promptHtml: `${a} ${op} ${b} =`, inputType: "number", answer: ans, answerDisplay: `${ans}` };
                        }
                        return makeVerticalBlank(isAdd ? "+" : "-", a, b, 2);
                    }
                },
                {
                    id: "g2-u4",
                    code: "2-4",
                    title: "九九乘法特訓",
                    desc: "小二最核心基礎！練到看到題目一秒就能答出。",
                    basicDesc: "2～9 九九乘法綜合",
                    advDesc: "乘法挖空填空（□ × 7 = 56）",
                    generate(stage) {
                        const a = randInt(2, 9), b = randInt(2, 9);
                        const p = a * b;
                        if (stage === "basic") {
                            return { key: `g2u4b:${a}:${b}`, promptHtml: `${a} × ${b} =`, inputType: "number", answer: p, answerDisplay: `${p}` };
                        }
                        const hideFirst = Math.random() < 0.5;
                        return {
                            key: `g2u4a:${a}:${b}:${hideFirst}`,
                            promptHtml: hideFirst ? `${blankBoxHtml()} × ${b} = ${p}` : `${a} × ${blankBoxHtml()} = ${p}`,
                            promptNote: "想一想九九乘法表，□ 是多少？",
                            inputType: "number",
                            answer: hideFirst ? a : b,
                            answerDisplay: `${hideFirst ? a : b}`,
                            explain: `因為 ${a} × ${b} = ${p}`
                        };
                    }
                },
                {
                    id: "g2-u5",
                    code: "2-5",
                    title: "乘與加減兩步驟",
                    desc: "結合九九乘法與加減法，建立先乘後加減觀念。",
                    basicDesc: "先乘後加、先乘後減兩步驟",
                    advDesc: "乘加減算式挖空逆推",
                    generate(stage) {
                        const a = randInt(2, 9), b = randInt(2, 9), p = a * b;
                        const isAdd = Math.random() < 0.55;
                        const c = isAdd ? randInt(5, 35) : randInt(2, Math.max(3, p - 2));
                        const ans = isAdd ? p + c : p - c;
                        const op = isAdd ? "+" : "−";
                        if (stage === "basic") {
                            return {
                                key: `g2u5b:${a}:${b}:${op}:${c}`,
                                promptHtml: `${a} × ${b} ${op} ${c} =`,
                                inputType: "number",
                                answer: ans,
                                answerDisplay: `${ans}`,
                                explain: `先算 ${a} × ${b} = ${p}，再算 ${p} ${op} ${c} = ${ans}`
                            };
                        }
                        return {
                            key: `g2u5a:${a}:${b}:${op}:${c}`,
                            promptHtml: `${a} × ${blankBoxHtml()} ${op} ${c} = ${ans}`,
                            promptNote: "先推算前面乘法是多少，再找 □",
                            inputType: "number",
                            answer: b,
                            answerDisplay: `${b}`,
                            explain: `${a} × ${b} = ${p}，${p} ${op} ${c} = ${ans}`
                        };
                    }
                },
                {
                    id: "g2-u6",
                    code: "2-6",
                    title: "單位換算（公尺公分・時分）",
                    desc: "小二必考基礎單位：1 公尺 = 100 公分、1 小時 = 60 分鐘。",
                    basicDesc: "公尺↔公分、小時↔分鐘單向換算",
                    advDesc: "複名數換算與比較挖空",
                    generate(stage) {
                        const type = randInt(0, 1);
                        if (type === 0) { // m & cm
                            const m = randInt(1, 8), cm = randInt(5, 95);
                            const total = m * 100 + cm;
                            if (stage === "basic") {
                                return {
                                    key: `g2u6b:m:${m}:${cm}`,
                                    promptHtml: `${m} 公尺 ${cm} 公分 =`,
                                    unitSuffix: "公分",
                                    inputType: "number",
                                    answer: total,
                                    answerDisplay: `${total} 公分`,
                                    explain: `1 公尺 = 100 公分，${m} × 100 + ${cm} = ${total}`
                                };
                            }
                            return {
                                key: `g2u6a:m:${total}`,
                                promptHtml: `${total} 公分 = 幾公尺 幾公分？`,
                                inputType: "pair",
                                labels: ["公尺", "公分"],
                                answers: [m, cm],
                                answerDisplay: `${m} 公尺 ${cm} 公分`,
                                explain: `${total} = ${m * 100} + ${cm} = ${m} 公尺 ${cm} 公分`
                            };
                        } else { // hr & min
                            const h = randInt(1, 3), min = randInt(5, 55);
                            const total = h * 60 + min;
                            if (stage === "basic") {
                                return {
                                    key: `g2u6b:t:${h}:${min}`,
                                    promptHtml: `${h} 小時 ${min} 分鐘 =`,
                                    unitSuffix: "分鐘",
                                    inputType: "number",
                                    answer: total,
                                    answerDisplay: `${total} 分鐘`,
                                    explain: `1 小時 = 60 分鐘，${h} × 60 + ${min} = ${total}`
                                };
                            }
                            return {
                                key: `g2u6a:t:${total}`,
                                promptHtml: `${total} 分鐘 = 幾小時 幾分鐘？`,
                                inputType: "pair",
                                labels: ["小時", "分鐘"],
                                answers: [h, min],
                                answerDisplay: `${h} 小時 ${min} 分鐘`,
                                explain: `${total} = ${h} × 60 + ${min}`
                            };
                        }
                    }
                }
            ]
        },
        {
            id: "g3",
            shortName: "三年級",
            title: "三年級・多位數乘除與分數小數起點",
            badge: "G3",
            color: "cyan",
            units: [
                {
                    id: "g3-u1",
                    code: "3-1",
                    title: "三、四位數加減（含連續退位）",
                    desc: "克服四位數進退位與「跨零借位」魔王題！",
                    basicDesc: "三、四位數標準直式加減",
                    advDesc: "跨零連續借位（如 2000 − 648）與直式挖空",
                    generate(stage) {
                        if (stage === "basic") {
                            const isAdd = Math.random() < 0.5;
                            const a = isAdd ? randInt(1250, 5600) : randInt(2500, 8900);
                            const b = isAdd ? randInt(1150, 3900) : randInt(1120, a - 250);
                            const op = isAdd ? "+" : "−";
                            const ans = isAdd ? a + b : a - b;
                            return { key: `g3u1b:${op}:${a}:${b}`, promptHtml: `${a} ${op} ${b} =`, inputType: "number", answer: ans, answerDisplay: `${ans}` };
                        }
                        if (Math.random() < 0.55) {
                            // Cross-zero borrowing!
                            const thousands = randInt(1, 8) * 1000 + pick([0, 0, 2, 5, 10, 100]);
                            const b = randInt(234, thousands - 123);
                            return {
                                key: `g3u1a:z:${thousands}:${b}`,
                                promptHtml: `${thousands} − ${b} =`,
                                promptNote: "小心連續向高位借位喔！",
                                inputType: "number",
                                answer: thousands - b,
                                answerDisplay: `${thousands - b}`,
                                explain: `${thousands} − ${b} = ${thousands - b}`
                            };
                        }
                        const isAdd = Math.random() < 0.5;
                        const a = randInt(1200, 4800), b = isAdd ? randInt(1100, 3900) : randInt(600, a - 200);
                        return makeVerticalBlank(isAdd ? "+" : "-", a, b, 2);
                    }
                },
                {
                    id: "g3-u2",
                    code: "3-2",
                    title: "二、三位數 × 一位數",
                    desc: "多位數乘以一位數直式乘法與連續進位。",
                    basicDesc: "二、三位數 × 一位數標準計算",
                    advDesc: "直式乘法挖空（蟲食算）",
                    generate(stage) {
                        const a = Math.random() < 0.4 ? randInt(24, 98) : randInt(124, 896);
                        const b = randInt(3, 9);
                        if (stage === "basic") {
                            return { key: `g3u2b:${a}:${b}`, promptHtml: `${a} × ${b} =`, inputType: "number", answer: a * b, answerDisplay: `${a * b}` };
                        }
                        return makeVerticalBlank("×", a, b, 2);
                    }
                },
                {
                    id: "g3-u3",
                    code: "3-3",
                    title: "表內與有餘數除法",
                    desc: "熟悉商與餘數的關係（餘數一定要比除數小！）。",
                    basicDesc: "有餘數除法（求商與餘數）",
                    advDesc: "被除數逆推挖空（□ ÷ 7 = 8 ⋯ 5）",
                    generate(stage) {
                        const d = randInt(3, 9), q = randInt(2, 9), r = randInt(1, d - 1);
                        const dividend = d * q + r;
                        if (stage === "basic") {
                            return {
                                key: `g3u3b:${dividend}:${d}`,
                                promptHtml: `${dividend} ÷ ${d} =`,
                                inputType: "remainder",
                                q, r,
                                answerDisplay: `${q} ⋯ ${r}`,
                                explain: `${d} × ${q} = ${d * q}，${dividend} − ${d * q} = ${r}`
                            };
                        }
                        return {
                            key: `g3u3a:${dividend}:${d}`,
                            promptHtml: `${blankBoxHtml()} ÷ ${d} = ${q} ⋯ ${r}`,
                            promptNote: "想想：被除數 = 除數 × 商 + 餘數",
                            inputType: "number",
                            answer: dividend,
                            answerDisplay: `${dividend}`,
                            explain: `${d} × ${q} + ${r} = ${dividend}`
                        };
                    }
                },
                {
                    id: "g3-u4",
                    code: "3-4",
                    title: "二、三位數 ÷ 一位數（直式）",
                    desc: "直式長除法練習，含整除、有餘數、商中間有 0。",
                    basicDesc: "二、三位數 ÷ 一位數（求商與餘數）",
                    advDesc: "商中間有 0 的直式除法與逆推",
                    generate(stage) {
                        const d = randInt(2, 9);
                        if (stage === "basic") {
                            const dividend = randInt(42, 860);
                            const q = Math.floor(dividend / d), r = dividend % d;
                            return {
                                key: `g3u4b:${dividend}:${d}`,
                                promptHtml: `${dividend} ÷ ${d} =`,
                                promptNote: "整除的話餘數填 0 或留空",
                                inputType: "remainder",
                                q, r,
                                answerDisplay: r === 0 ? `${q}（整除）` : `${q} ⋯ ${r}`,
                                explain: `${d} × ${q} + ${r} = ${dividend}`
                            };
                        }
                        if (Math.random() < 0.6) {
                            // Quotient with 0 in tens place, e.g., 204 * 3 = 612 + r
                            const q = randInt(1, 3) * 100 + randInt(1, 9);
                            const r = Math.random() < 0.5 ? 0 : randInt(1, d - 1);
                            const dividend = q * d + r;
                            return {
                                key: `g3u4a:z:${dividend}:${d}`,
                                promptHtml: `${dividend} ÷ ${d} =`,
                                promptNote: "小心！商的中間可能有 0 喔",
                                inputType: "remainder",
                                q, r,
                                answerDisplay: r === 0 ? `${q}（整除）` : `${q} ⋯ ${r}`,
                                explain: `${d} × ${q} + ${r} = ${dividend}`
                            };
                        }
                        const q = randInt(12, 48), r = randInt(1, d - 1), dividend = q * d + r;
                        return {
                            key: `g3u4a:rev:${dividend}:${d}`,
                            promptHtml: `${blankBoxHtml()} ÷ ${d} = ${q} ⋯ ${r}`,
                            promptNote: "逆推被除數",
                            inputType: "number",
                            answer: dividend,
                            answerDisplay: `${dividend}`,
                            explain: `${d} × ${q} + ${r} = ${dividend}`
                        };
                    }
                },
                {
                    id: "g3-u5",
                    code: "3-5",
                    title: "同分母分數加減",
                    desc: "分母不變、分子相加減（同分母，不用約分）。",
                    basicDesc: "同分母真分數加減（結果 ≤ 1）",
                    advDesc: "同分母分數挖空填空（1 − □ = 3/8）",
                    generate(stage) {
                        const den = pick([3, 4, 5, 6, 7, 8, 9, 10, 12]);
                        const isAdd = Math.random() < 0.5;
                        let a, b, ansNum;
                        if (isAdd) {
                            a = randInt(1, den - 2); b = randInt(1, den - a); ansNum = a + b;
                        } else {
                            a = randInt(2, den); b = randInt(1, a - 1); ansNum = a - b;
                        }
                        const r = reduceFrac(ansNum, den);
                        const op = isAdd ? "+" : "−";
                        const leftHtml = a === den ? `1` : fracHtml(a, den);
                        const rawAnsDisp = ansNum === den ? `1（或 ${den}/${den}）` : `${ansNum}/${den}`;
                        if (stage === "basic") {
                            return {
                                key: `g3u5b:${op}:${a}:${b}:${den}`,
                                promptHtml: `${leftHtml} ${op} ${fracHtml(b, den)} =`,
                                promptNote: "分母跟題目一樣即可（不用約分；答案是 1 可直接填整數格）",
                                inputType: "fraction",
                                requireReduced: false,
                                expectedDen: den,
                                num: r.num, den: r.den,
                                answerDisplay: rawAnsDisp,
                                explain: `分子計算：${a} ${op} ${b} = ${ansNum}，答案為 ${rawAnsDisp}`
                            };
                        }
                        const target = reduceFrac(b, den);
                        return {
                            key: `g3u5a:${op}:${a}:${b}:${den}`,
                            promptHtml: `${leftHtml} ${op} ${blankBoxHtml()} = ${ansNum === den ? "1" : fracHtml(ansNum, den)}`,
                            promptNote: "算出 □ 裡的分數，分母跟題目一樣即可（不用約分）",
                            inputType: "fraction",
                            requireReduced: false,
                            expectedDen: den,
                            num: target.num, den: target.den,
                            answerDisplay: `${b}/${den}`,
                            explain: `□ = ${b}/${den}`
                        };
                    }
                },
                {
                    id: "g3-u6",
                    code: "3-6",
                    title: "一位小數加減",
                    desc: "直式對齊小數點，練習一位小數的進退位加減。",
                    basicDesc: "一位小數標準加減（含整數減小數）",
                    advDesc: "一位小數加減挖空逆推",
                    generate(stage) {
                        const isAdd = Math.random() < 0.5;
                        let a10, b10, ans10;
                        if (isAdd) {
                            a10 = randInt(12, 98); b10 = randInt(5, 89); ans10 = a10 + b10;
                        } else {
                            a10 = Math.random() < 0.35 ? randInt(3, 12) * 10 : randInt(25, 125);
                            b10 = randInt(4, a10 - 3); ans10 = a10 - b10;
                        }
                        const a = a10 / 10, b = b10 / 10, ans = ans10 / 10;
                        const op = isAdd ? "+" : "−";
                        if (stage === "basic") {
                            return { key: `g3u6b:${op}:${a10}:${b10}`, promptHtml: `${fmtDec(a)} ${op} ${fmtDec(b)} =`, inputType: "number", answer: ans, answerDisplay: fmtDec(ans) };
                        }
                        return {
                            key: `g3u6a:${op}:${a10}:${b10}`,
                            promptHtml: `${fmtDec(a)} ${op} ${blankBoxHtml()} = ${fmtDec(ans)}`,
                            promptNote: "小心對齊小數點，算出 □",
                            inputType: "number",
                            answer: b,
                            answerDisplay: fmtDec(b),
                            explain: `${fmtDec(a)} ${op} ${fmtDec(b)} = ${fmtDec(ans)}`
                        };
                    }
                },
                {
                    id: "g3-u7",
                    code: "3-7",
                    title: "單位換算（毫米・公克公斤・分秒）",
                    desc: "1 公分 = 10 毫米、1 公斤 = 1000 公克、1 分 = 60 秒。",
                    basicDesc: "常見長度、重量、時間基本換算",
                    advDesc: "複名數拆解與進階換算",
                    generate(stage) {
                        const kind = randInt(0, 2);
                        if (kind === 0) { // kg & g
                            const kg = randInt(1, 6), g = randInt(50, 950);
                            const total = kg * 1000 + g;
                            if (stage === "basic") {
                                return { key: `g3u7b:kg:${total}`, promptHtml: `${kg} 公斤 ${g} 公克 =`, unitSuffix: "公克", inputType: "number", answer: total, answerDisplay: `${total} 公克` };
                            }
                            return { key: `g3u7a:kg:${total}`, promptHtml: `${total} 公克 = 幾公斤 幾公克？`, inputType: "pair", labels: ["公斤", "公克"], answers: [kg, g], answerDisplay: `${kg} 公斤 ${g} 公克` };
                        } else if (kind === 1) { // cm & mm
                            const cm = randInt(2, 18), mm = randInt(1, 9);
                            const total = cm * 10 + mm;
                            if (stage === "basic") {
                                return { key: `g3u7b:mm:${total}`, promptHtml: `${cm} 公分 ${mm} 毫米 =`, unitSuffix: "毫米", inputType: "number", answer: total, answerDisplay: `${total} 毫米` };
                            }
                            return { key: `g3u7a:mm:${total}`, promptHtml: `${total} 毫米 = 幾公分 幾毫米？`, inputType: "pair", labels: ["公分", "毫米"], answers: [cm, mm], answerDisplay: `${cm} 公分 ${mm} 毫米` };
                        } else { // min & sec
                            const m = randInt(1, 5), s = randInt(5, 55);
                            const total = m * 60 + s;
                            if (stage === "basic") {
                                return { key: `g3u7b:s:${total}`, promptHtml: `${m} 分鐘 ${s} 秒 =`, unitSuffix: "秒", inputType: "number", answer: total, answerDisplay: `${total} 秒` };
                            }
                            return { key: `g3u7a:s:${total}`, promptHtml: `${total} 秒 = 幾分鐘 幾秒？`, inputType: "pair", labels: ["分鐘", "秒"], answers: [m, s], answerDisplay: `${m} 分鐘 ${s} 秒` };
                        }
                    }
                }
            ]
        },
        {
            id: "g4",
            shortName: "四年級",
            title: "四年級・多位數乘除、四則與帶分數",
            badge: "G4",
            color: "sky",
            units: [
                {
                    id: "g4-u0",
                    code: "4-1",
                    title: "一億以內的大數加減（四上）",
                    desc: "熟悉萬位、千萬位對齊與進退位，計算一億以內的大數加減。",
                    basicDesc: "一億以內大數加減（五～八位數）",
                    advDesc: "跨多零大數借位減法與挖空逆推",
                    generate(stage) {
                        const isAdd = Math.random() < 0.5;
                        if (stage === "basic") {
                            const scale = pick([1, 10, 100, 1000, 10000]);
                            let a, b;
                            if (scale >= 1000) {
                                // 幾萬～幾千萬（尾數帶 0 方便讀萬位）
                                a = randInt(125, 4895) * scale;
                                b = isAdd ? randInt(115, Math.min(4800, Math.floor((99999999 - a) / scale))) * scale : randInt(105, Math.max(106, Math.floor(a / scale) - 25)) * scale;
                            } else {
                                // 完整 5～7 位數直式對齊
                                a = randInt(12500, 4850000);
                                b = isAdd ? randInt(11500, Math.min(4850000, 99999999 - a)) : randInt(10500, a - 1200);
                            }
                            const op = isAdd ? "+" : "−";
                            const ans = isAdd ? a + b : a - b;
                            return {
                                key: `g4u0b:${op}:${a}:${b}`,
                                promptHtml: `${a.toLocaleString("en-US")} ${op} ${b.toLocaleString("en-US")} =`,
                                promptNote: "直式對齊個位數；答案直接填數字（逗號可填可不填）",
                                inputType: "number",
                                answer: ans,
                                answerDisplay: `${ans.toLocaleString("en-US")}`
                            };
                        }
                        if (Math.random() < 0.55) {
                            // Cross-zero big subtraction within 100,000,000 (e.g. 10,000,000 - 3,468,500)
                            const base = pick([100000, 500000, 1000000, 5000000, 10000000, 50000000, 80000000]);
                            const b = randInt(Math.floor(base * 0.12), Math.floor(base * 0.85));
                            const ans = base - b;
                            return {
                                key: `g4u0a:z:${base}:${b}`,
                                promptHtml: `${base.toLocaleString("en-US")} − ${b.toLocaleString("en-US")} =`,
                                promptNote: "小心連續跨零向高位借位！",
                                inputType: "number",
                                answer: ans,
                                answerDisplay: `${ans.toLocaleString("en-US")}`
                            };
                        }
                        const scale = pick([1000, 10000]);
                        const a = randInt(120, 4500) * scale;
                        const b = randInt(110, 4200) * scale;
                        const sum = a + b;
                        return {
                            key: `g4u0a:rev:${a}:${b}`,
                            promptHtml: `${a.toLocaleString("en-US")} + ${blankBoxHtml()} = ${sum.toLocaleString("en-US")}`,
                            promptNote: "逆推 □ 裡的大數",
                            inputType: "number",
                            answer: b,
                            answerDisplay: `${b.toLocaleString("en-US")}`,
                            explain: `${sum.toLocaleString("en-US")} − ${a.toLocaleString("en-US")} = ${b.toLocaleString("en-US")}`
                        };
                    }
                },
                {
                    id: "g4-u1",
                    code: "4-2",
                    title: "整數的乘法（四上）",
                    desc: "完全對齊課本位數：四位數 × 一位數、二位數 × 二位數、四位數 × 二位數。",
                    basicDesc: "四位×一位、二位×二位、四位×二位",
                    advDesc: "含中間有 0 的四位數乘法與未知數挖空",
                    generate(stage) {
                        const mode = randInt(0, 2); // 0: 4x1, 1: 2x2, 2: 4x2
                        if (stage === "basic") {
                            let a, b, note;
                            if (mode === 0) {
                                a = randInt(1002, 9998); b = randInt(2, 9);
                                note = "四位數 × 一位數";
                            } else if (mode === 1) {
                                a = randInt(12, 98); b = randInt(12, 98);
                                note = "二位數 × 二位數";
                            } else {
                                a = randInt(1012, 9896); b = randInt(12, 89);
                                note = "四位數 × 二位數";
                            }
                            const ans = a * b;
                            return { key: `g4u1b:${mode}:${a}:${b}`, promptHtml: `${a} × ${b} =`, promptNote: note, inputType: "number", answer: ans, answerDisplay: `${ans}` };
                        }
                        if (mode === 0) {
                            // 4-digit with middle zeros × 2-digit
                            const a = randInt(1, 9) * 1000 + randInt(1, 9) * 10 + randInt(1, 9); // e.g. 3047
                            const b = randInt(12, 89);
                            return { key: `g4u1a:z:${a}:${b}`, promptHtml: `${a} × ${b} =`, promptNote: "小心四位數中間有 0 的位數對齊！", inputType: "number", answer: a * b, answerDisplay: `${a * b}` };
                        } else if (mode === 1) {
                            const a = randInt(1002, 4998), b = randInt(3, 9);
                            return makeVerticalBlank("×", a, b, 2);
                        }
                        const a = randInt(12, 98), b = randInt(12, 89);
                        return {
                            key: `g4u1a:rev:${a}:${b}`,
                            promptHtml: `${blankBoxHtml()} × ${b} = ${a * b}`,
                            promptNote: "逆推被乘數（可用除法驗算）",
                            inputType: "number",
                            answer: a,
                            answerDisplay: `${a}`,
                            explain: `${a * b} ÷ ${b} = ${a}`
                        };
                    }
                },
                {
                    id: "g4-u2",
                    code: "4-3",
                    title: "整數的除法（四上）",
                    desc: "完全對齊課本位數：四位÷一位、二位÷二位、三位÷二位、四位÷二位。",
                    basicDesc: "四位÷一位、二／三／四位÷二位（求商與餘數）",
                    advDesc: "商中間有 0 的四位數除法與被除數逆推",
                    generate(stage) {
                        const mode = randInt(0, 3); // 0: 4÷1, 1: 2÷2, 2: 3÷2, 3: 4÷2
                        if (stage === "basic") {
                            let d, dividend, note;
                            if (mode === 0) {
                                d = randInt(2, 9);
                                dividend = randInt(1000, 9999);
                                note = "四位數 ÷ 一位數（整除時餘數可填 0 或留空）";
                            } else if (mode === 1) {
                                d = randInt(11, 45);
                                const maxQ = Math.floor(99 / d);
                                const q0 = randInt(1, Math.max(1, maxQ));
                                const maxR = Math.min(d - 1, 99 - d * q0);
                                const r0 = randInt(0, Math.max(0, maxR));
                                dividend = d * q0 + r0;
                                note = "二位數 ÷ 二位數（整除時餘數可填 0 或留空）";
                            } else if (mode === 2) {
                                d = randInt(12, 89);
                                dividend = randInt(100, 999);
                                note = "三位數 ÷ 二位數（整除時餘數可填 0 或留空）";
                            } else {
                                d = randInt(12, 89);
                                dividend = randInt(1000, 9999);
                                note = "四位數 ÷ 二位數（整除時餘數可填 0 或留空）";
                            }
                            const q = Math.floor(dividend / d);
                            const r = dividend % d;
                            return {
                                key: `g4u2b:${mode}:${dividend}:${d}`,
                                promptHtml: `${dividend} ÷ ${d} =`,
                                promptNote: note,
                                inputType: "remainder",
                                q, r,
                                answerDisplay: r === 0 ? `${q}（整除）` : `${q} ⋯ ${r}`,
                                explain: `${d} × ${q} + ${r} = ${dividend}`
                            };
                        }
                        if (Math.random() < 0.55) {
                            // 4-digit ÷ 2-digit with 0 in quotient (e.g. 204 * 23 + r = 4700)
                            const d = randInt(13, 45);
                            const q = randInt(1, 2) * 100 + randInt(1, 9);
                            const r = randInt(1, d - 1);
                            const dividend = d * q + r;
                            if (dividend <= 9999) {
                                return {
                                    key: `g4u2a:z:${dividend}:${d}`,
                                    promptHtml: `${dividend} ÷ ${d} =`,
                                    promptNote: "四位數 ÷ 二位數，小心商的中間有 0！",
                                    inputType: "remainder",
                                    q, r,
                                    answerDisplay: `${q} ⋯ ${r}`,
                                    explain: `${d} × ${q} + ${r} = ${dividend}`
                                };
                            }
                        }
                        const d = randInt(12, 68), q = randInt(12, 85), r = randInt(1, d - 1);
                        const dividend = d * q + r;
                        return {
                            key: `g4u2a:rev:${dividend}:${d}`,
                            promptHtml: `${blankBoxHtml()} ÷ ${d} = ${q} ⋯ ${r}`,
                            promptNote: "逆推被除數（除數 × 商 + 餘數）",
                            inputType: "number",
                            answer: dividend,
                            answerDisplay: `${dividend}`,
                            explain: `${d} × ${q} + ${r} = ${dividend}`
                        };
                    }
                },
                {
                    id: "g4-u8",
                    code: "4-4",
                    title: "多位數乘除與末位是 0（四下）",
                    desc: "三四位×三位、末幾位是 0 的乘法、三四位÷三位、末幾位是 0 的除法。",
                    basicDesc: "三四位×三位、末位是0乘法、三四位÷三位、末位是0除法",
                    advDesc: "末位是 0 的除法餘數陷阱與未知數挖空",
                    generate(stage) {
                        const mode = randInt(0, 3); // 0: 3/4x3, 1: trailing-0 mul, 2: 3/4÷3, 3: trailing-0 div
                        if (stage === "basic") {
                            if (mode === 0) {
                                const isFour = Math.random() < 0.5;
                                const a = isFour ? randInt(1012, 4986) : randInt(105, 989);
                                const b = randInt(105, 896);
                                return {
                                    key: `g4u8b:m3:${a}:${b}`,
                                    promptHtml: `${a} × ${b} =`,
                                    promptNote: isFour ? "四位數 × 三位數" : "三位數 × 三位數",
                                    inputType: "number",
                                    answer: a * b,
                                    answerDisplay: `${a * b}`
                                };
                            } else if (mode === 1) {
                                const a = randInt(12, 95) * pick([10, 100, 1000]);
                                const b = randInt(2, 89) * pick([10, 100]);
                                const ans = a * b;
                                return {
                                    key: `g4u8b:mz:${a}:${b}`,
                                    promptHtml: `${a} × ${b} =`,
                                    promptNote: "末幾位是 0 的乘法（先把前面數字相乘，再補上全部的 0）",
                                    inputType: "number",
                                    answer: ans,
                                    answerDisplay: `${ans}`
                                };
                            } else if (mode === 2) {
                                const d = randInt(105, 695);
                                const isFour = Math.random() < 0.6;
                                const dividend = isFour ? randInt(1000, 9999) : randInt(Math.max(d + 10, 200), 999);
                                const q = Math.floor(dividend / d), r = dividend % d;
                                return {
                                    key: `g4u8b:d3:${dividend}:${d}`,
                                    promptHtml: `${dividend} ÷ ${d} =`,
                                    promptNote: `${isFour ? "四位數" : "三位數"} ÷ 三位數（整除時餘數可填 0 或留空）`,
                                    inputType: "remainder",
                                    q, r,
                                    answerDisplay: r === 0 ? `${q}（整除）` : `${q} ⋯ ${r}`,
                                    explain: `${d} × ${q} + ${r} = ${dividend}`
                                };
                            } else {
                                const baseD = randInt(3, 45);
                                const zeros = pick([10, 100, 1000]);
                                const d = baseD * zeros;
                                const q = randInt(2, 48);
                                const rawR = Math.random() < 0.45 ? 0 : randInt(1, baseD - 1);
                                const r = rawR * zeros;
                                const dividend = d * q + r;
                                return {
                                    key: `g4u8b:dz:${dividend}:${d}`,
                                    promptHtml: `${dividend} ÷ ${d} =`,
                                    promptNote: "末幾位是 0 的除法（劃掉相同的 0 再除，有餘數要記得把 0 補回來！）",
                                    inputType: "remainder",
                                    q, r,
                                    answerDisplay: r === 0 ? `${q}（整除）` : `${q} ⋯ ${r}`,
                                    explain: r === 0 ? `${dividend} ÷ ${d} = ${q}` : `同劃掉 0 後餘 ${rawR}，補回 0 得餘數 ${r}`
                                };
                            }
                        }
                        // Advanced: trailing-zero remainder focus + fill-in-the-blank
                        if (mode <= 1) {
                            const baseD = randInt(4, 38);
                            const zeros = pick([100, 1000]);
                            const d = baseD * zeros;
                            const q = randInt(5, 42);
                            const rawR = randInt(1, baseD - 1);
                            const r = rawR * zeros;
                            const dividend = d * q + r;
                            return {
                                key: `g4u8a:dz:${dividend}:${d}`,
                                promptHtml: `${dividend} ÷ ${d} =`,
                                promptNote: "段考必考陷阱！末位劃掉幾個 0，餘數就要補回幾個 0！",
                                inputType: "remainder",
                                q, r,
                                answerDisplay: `${q} ⋯ ${r}`,
                                explain: `劃掉 0 後餘 ${rawR}，補回 0 後真正的餘數是 ${r}`
                            };
                        } else if (mode === 2) {
                            const a = randInt(12, 85) * pick([10, 100]);
                            const b = randInt(2, 45) * pick([10, 100]);
                            return {
                                key: `g4u8a:mrev:${a}:${b}`,
                                promptHtml: `${a} × ${blankBoxHtml()} = ${a * b}`,
                                promptNote: "小心數清楚後面有幾個 0，算出 □",
                                inputType: "number",
                                answer: b,
                                answerDisplay: `${b}`,
                                explain: `${a * b} ÷ ${a} = ${b}`
                            };
                        }
                        const d = randInt(11, 45) * 100, q = randInt(4, 32), r = randInt(1, 9) * 100;
                        const dividend = d * q + r;
                        return {
                            key: `g4u8a:drev:${dividend}:${d}`,
                            promptHtml: `${blankBoxHtml()} ÷ ${d} = ${q} ⋯ ${r}`,
                            promptNote: "逆推被除數 □",
                            inputType: "number",
                            answer: dividend,
                            answerDisplay: `${dividend}`,
                            explain: `${d} × ${q} + ${r} = ${dividend}`
                        };
                    }
                },
                {
                    id: "g4-u3",
                    code: "4-5",
                    title: "整數四則混合運算",
                    desc: "掌握「有括號先算、先乘除後加減、由左而右」鐵則。",
                    basicDesc: "兩步驟與三步驟標準四則運算",
                    advDesc: "括號運算與四則挖空逆推",
                    generate(stage) {
                        const mode = randInt(0, 2);
                        if (stage === "basic") {
                            if (mode === 0) { // a + b * c
                                const a = randInt(15, 85), b = randInt(3, 12), c = randInt(3, 9);
                                const ans = a + b * c;
                                return { key: `g4u3b:0:${a}:${b}:${c}`, promptHtml: `${a} + ${b} × ${c} =`, inputType: "number", answer: ans, answerDisplay: `${ans}`, explain: `先算乘法 ${b}×${c}=${b*c}，再加 ${a}` };
                            } else if (mode === 1) { // (a - b) * c
                                const b = randInt(12, 45), a = b + randInt(5, 25), c = randInt(3, 9);
                                const ans = (a - b) * c;
                                return { key: `g4u3b:1:${a}:${b}:${c}`, promptHtml: `(${a} − ${b}) × ${c} =`, inputType: "number", answer: ans, answerDisplay: `${ans}`, explain: `括號先算 ${a}−${b}=${a-b}，再乘 ${c}` };
                            } else { // a - b / c
                                const c = randInt(3, 9), q = randInt(4, 15), b = c * q, a = q + randInt(15, 70);
                                const ans = a - q;
                                return { key: `g4u3b:2:${a}:${b}:${c}`, promptHtml: `${a} − ${b} ÷ ${c} =`, inputType: "number", answer: ans, answerDisplay: `${ans}`, explain: `先算除法 ${b}÷${c}=${q}，再算 ${a}−${q}` };
                            }
                        }
                        // Advanced: unknown inside parentheses or mixed
                        if (mode === 0) {
                            const x = randInt(6, 28), b = randInt(4, 18), c = randInt(3, 8);
                            const ans = (x + b) * c;
                            return {
                                key: `g4u3a:0:${x}:${b}:${c}`,
                                promptHtml: `(${blankBoxHtml()} + ${b}) × ${c} = ${ans}`,
                                promptNote: "先把括號看成一整個數來逆推",
                                inputType: "number",
                                answer: x,
                                answerDisplay: `${x}`,
                                explain: `${ans} ÷ ${c} = ${x + b}，再減 ${b} 得 ${x}`
                            };
                        } else {
                            const a = randInt(50, 120), x = randInt(4, 12), c = randInt(3, 8);
                            const ans = a - x * c;
                            if (ans <= 0) {
                                const a2 = x * c + randInt(10, 45);
                                return {
                                    key: `g4u3a:1:${a2}:${x}:${c}`,
                                    promptHtml: `${a2} − ${blankBoxHtml()} × ${c} = ${a2 - x * c}`,
                                    promptNote: "先算出後面乘法是多少",
                                    inputType: "number",
                                    answer: x,
                                    answerDisplay: `${x}`,
                                    explain: `${x} × ${c} = ${x * c}`
                                };
                            }
                            return {
                                key: `g4u3a:1:${a}:${x}:${c}`,
                                promptHtml: `${a} − ${blankBoxHtml()} × ${c} = ${ans}`,
                                promptNote: "先算出後面乘法是多少",
                                inputType: "number",
                                answer: x,
                                answerDisplay: `${x}`,
                                explain: `${a} − ${ans} = ${x * c}，再除以 ${c} 得 ${x}`
                            };
                        }
                    }
                },
                {
                    id: "g4-u4",
                    code: "4-6",
                    title: "同分母帶分數加減",
                    desc: "練習帶分數進位加、向整數借 1 的退位減（同分母，不用約分）。",
                    basicDesc: "同分母帶分數進位加與借位減",
                    advDesc: "帶分數加減挖空逆推",
                    generate(stage) {
                        const den = pick([4, 5, 6, 7, 8, 9, 10, 12]);
                        const isAdd = Math.random() < 0.45;
                        let w1, n1, w2, n2, ansNum;
                        if (isAdd) {
                            w1 = randInt(1, 4); w2 = randInt(1, 3);
                            n1 = randInt(2, den - 1); n2 = randInt(den - n1 + 1, den - 1); // triggers carry!
                            ansNum = (w1 + w2) * den + n1 + n2;
                        } else {
                            w2 = randInt(1, 3); w1 = w2 + randInt(1, 3);
                            n1 = randInt(1, den - 2); n2 = randInt(n1 + 1, den - 1); // triggers borrow!
                            ansNum = (w1 * den + n1) - (w2 * den + n2);
                        }
                        const op = isAdd ? "+" : "−";
                        const r = reduceFrac(ansNum, den);
                        const rawWhole = Math.floor(ansNum / den);
                        const rawRem = ansNum % den;
                        const rawDisplay = rawRem === 0
                            ? `${rawWhole}`
                            : `${rawWhole} 又 ${rawRem}/${den}（或 ${ansNum}/${den}）`;
                        if (stage === "basic") {
                            return {
                                key: `g4u4b:${op}:${w1}:${n1}:${w2}:${n2}:${den}`,
                                promptHtml: `${fracHtml(n1, den, w1)} ${op} ${fracHtml(n2, den, w2)} =`,
                                promptNote: "答案可寫帶分數或假分數，分母跟題目一樣即可（不用約分）",
                                inputType: "fraction",
                                requireReduced: false,
                                expectedDen: den,
                                num: r.num, den: r.den,
                                answerDisplay: rawDisplay,
                                explain: `同分母加減計算結果為 ${rawDisplay}`
                            };
                        }
                        const raw2Num = w2 * den + n2;
                        const r2 = reduceFrac(raw2Num, den);
                        const raw2Display = `${w2} 又 ${n2}/${den}（或 ${raw2Num}/${den}）`;
                        const rhsHtml = rawRem === 0 ? `${rawWhole}` : fracHtml(rawRem, den, rawWhole);
                        return {
                            key: `g4u4a:${op}:${w1}:${n1}:${w2}:${n2}:${den}`,
                            promptHtml: `${fracHtml(n1, den, w1)} ${op} ${blankBoxHtml()} = ${rhsHtml}`,
                            promptNote: "算出 □ 裡的帶分數／分數，分母跟題目一樣即可（不用約分）",
                            inputType: "fraction",
                            requireReduced: false,
                            expectedDen: den,
                            num: r2.num, den: r2.den,
                            answerDisplay: raw2Display,
                            explain: `□ = ${raw2Display}`
                        };
                    }
                },
                {
                    id: "g4-u5",
                    code: "4-7",
                    title: "分數的整數倍",
                    desc: "分數 × 整數（含帶分數 × 整數，分母不變、不用約分）。",
                    basicDesc: "真分數與帶分數 × 整數",
                    advDesc: "分數整數倍挖空逆推",
                    generate(stage) {
                        const den = pick([3, 4, 5, 6, 8, 9, 10, 12]);
                        const w = Math.random() < 0.45 ? randInt(1, 3) : 0;
                        const n = randInt(1, den - 1);
                        const k = randInt(2, 8);
                        const rawNum = (w * den + n) * k;
                        const ans = reduceFrac(rawNum, den);
                        const rawWhole = Math.floor(rawNum / den);
                        const rawRem = rawNum % den;
                        const rawDisplay = rawRem === 0
                            ? `${rawWhole}（或 ${rawNum}/${den}）`
                            : (rawWhole > 0 ? `${rawWhole} 又 ${rawRem}/${den}（或 ${rawNum}/${den}）` : `${rawNum}/${den}`);
                        if (stage === "basic") {
                            return {
                                key: `g4u5b:${w}:${n}:${den}:${k}`,
                                promptHtml: `${fracHtml(n, den, w)} × ${k} =`,
                                promptNote: "答案可寫帶分數或假分數，分母跟題目一樣即可（不用約分）",
                                inputType: "fraction",
                                requireReduced: false,
                                expectedDen: den,
                                num: ans.num, den: ans.den,
                                answerDisplay: rawDisplay,
                                explain: `分子乘以 ${k} 得到 ${rawDisplay}`
                            };
                        }
                        const rhs = rawRem === 0 ? `${rawWhole}` : fracHtml(rawRem, den, rawWhole);
                        return {
                            key: `g4u5a:${w}:${n}:${den}:${k}`,
                            promptHtml: `${fracHtml(n, den, w)} × ${blankBoxHtml()} = ${rhs}`,
                            promptNote: "算出 □ 裡的整數",
                            inputType: "number",
                            answer: k,
                            answerDisplay: `${k}`,
                            explain: `因為乘以 ${k} 會得到 ${rawDisplay}`
                        };
                    }
                },
                {
                    id: "g4-u6",
                    code: "4-8",
                    title: "二位小數加減與小數 × 整數",
                    desc: "對齊小數點加減（含補 0 借位）與小數乘以整數。",
                    basicDesc: "二位小數加減、一位／二位小數 × 整數",
                    advDesc: "小數計算挖空與補 0 借位強化",
                    generate(stage) {
                        const mode = randInt(0, 2);
                        if (mode === 0) { // decimal add
                            const a = randInt(105, 895), b = randInt(25, 685);
                            const ans = roundDec((a + b) / 100);
                            if (stage === "basic") {
                                return { key: `g4u6b:+:${a}:${b}`, promptHtml: `${fmtDec(a / 100)} + ${fmtDec(b / 100)} =`, inputType: "number", answer: ans, answerDisplay: fmtDec(ans) };
                            }
                            return { key: `g4u6a:+:${a}:${b}`, promptHtml: `${fmtDec(a / 100)} + ${blankBoxHtml()} = ${fmtDec(ans)}`, promptNote: "算出 □ 裡的小數", inputType: "number", answer: roundDec(b / 100), answerDisplay: fmtDec(b / 100) };
                        } else if (mode === 1) { // decimal sub with different lengths (e.g. 5.2 - 1.75)
                            const a10 = randInt(31, 98), b100 = randInt(105, a10 * 10 - 15);
                            const ans = roundDec((a10 * 10 - b100) / 100);
                            if (stage === "basic") {
                                return { key: `g4u6b:-:${a10}:${b100}`, promptHtml: `${fmtDec(a10 / 10)} − ${fmtDec(b100 / 100)} =`, promptNote: "可在百分位補 0 再相減", inputType: "number", answer: ans, answerDisplay: fmtDec(ans) };
                            }
                            return { key: `g4u6a:-:${a10}:${b100}`, promptHtml: `${fmtDec(a10 / 10)} − ${blankBoxHtml()} = ${fmtDec(ans)}`, promptNote: "算出 □ 裡的小數", inputType: "number", answer: roundDec(b100 / 100), answerDisplay: fmtDec(b100 / 100) };
                        } else { // decimal * int
                            const a = randInt(12, 485), k = randInt(3, 15);
                            const ans = roundDec((a * k) / 100);
                            if (stage === "basic") {
                                return { key: `g4u6b:*:${a}:${k}`, promptHtml: `${fmtDec(a / 100)} × ${k} =`, inputType: "number", answer: ans, answerDisplay: fmtDec(ans) };
                            }
                            return { key: `g4u6a:*:${a}:${k}`, promptHtml: `${fmtDec(a / 100)} × ${blankBoxHtml()} = ${fmtDec(ans)}`, promptNote: "算出 □ 裡的整數", inputType: "number", answer: k, answerDisplay: `${k}` };
                        }
                    }
                },
                {
                    id: "g4-u7",
                    code: "4-9",
                    title: "單位換算（公里・公升・時間加減）",
                    desc: "1 公里 = 1000 公尺、1 公升 = 1000 毫升、時間複名數加減。",
                    basicDesc: "公里↔公尺、公升↔毫升、時間複名數加減",
                    advDesc: "小數單位換算與時間借位減法",
                    generate(stage) {
                        const kind = randInt(0, 2);
                        if (kind === 0) { // km & m
                            if (stage === "basic") {
                                const km = randInt(1, 8), m = randInt(50, 950);
                                return { key: `g4u7b:km:${km}:${m}`, promptHtml: `${km} 公里 ${m} 公尺 =`, unitSuffix: "公尺", inputType: "number", answer: km * 1000 + m, answerDisplay: `${km * 1000 + m} 公尺` };
                            }
                            const m = randInt(125, 685) * 10;
                            return { key: `g4u7a:km:${m}`, promptHtml: `${m} 公尺 =`, unitSuffix: "公里", promptNote: "用小數表示", inputType: "number", answer: roundDec(m / 1000), answerDisplay: `${fmtDec(m / 1000)} 公里` };
                        } else if (kind === 1) { // L & mL
                            if (stage === "basic") {
                                const l = randInt(1, 7), ml = randInt(25, 975);
                                return { key: `g4u7b:l:${l}:${ml}`, promptHtml: `${l} 公升 ${ml} 毫升 =`, unitSuffix: "毫升", inputType: "number", answer: l * 1000 + ml, answerDisplay: `${l * 1000 + ml} 毫升` };
                            }
                            const ml = randInt(15, 68) * 100 + pick([0, 50]);
                            return { key: `g4u7a:l:${ml}`, promptHtml: `${ml} 毫升 =`, unitSuffix: "公升", promptNote: "用小數表示", inputType: "number", answer: roundDec(ml / 1000), answerDisplay: `${fmtDec(ml / 1000)} 公升` };
                        } else { // time add/sub (hr & min)
                            const isAdd = stage === "basic";
                            if (isAdd) {
                                const h1 = randInt(1, 4), m1 = randInt(25, 55), h2 = randInt(1, 3), m2 = randInt(20, 50);
                                const tot = (h1 + h2) * 60 + m1 + m2;
                                const ah = Math.floor(tot / 60), am = tot % 60;
                                return { key: `g4u7b:t:${h1}:${m1}:${h2}:${m2}`, promptHtml: `${h1} 時 ${m1} 分 + ${h2} 時 ${m2} 分 =`, inputType: "pair", labels: ["時", "分"], answers: [ah, am], answerDisplay: `${ah} 時 ${am} 分` };
                            }
                            const h2 = randInt(1, 3), h1 = h2 + randInt(1, 4);
                            const m1 = randInt(5, 35), m2 = randInt(m1 + 10, 55); // borrow 60 min!
                            const tot = (h1 * 60 + m1) - (h2 * 60 + m2);
                            const ah = Math.floor(tot / 60), am = tot % 60;
                            return { key: `g4u7a:t:${h1}:${m1}:${h2}:${m2}`, promptHtml: `${h1} 時 ${m1} 分 − ${h2} 時 ${m2} 分 =`, promptNote: "分鐘不夠減，向小時借 1 時 = 60 分", inputType: "pair", labels: [ "時", "分" ], answers: [ah, am], answerDisplay: `${ah} 時 ${am} 分` };
                        }
                    }
                }
            ]
        },
        {
            id: "g5",
            shortName: "五年級",
            title: "五年級・異分母分數、小數乘除與因倍數",
            badge: "G5",
            color: "indigo",
            units: [
                {
                    id: "g5-u1",
                    code: "5-1",
                    title: "多步驟整數四則（含分配律）",
                    desc: "複雜括號運算與善用分配律、結合律簡化計算。",
                    basicDesc: "多步驟整數四則與分配律巧算",
                    advDesc: "多步驟算式未知數挖空",
                    generate(stage) {
                        if (stage === "basic") {
                            if (Math.random() < 0.5) {
                                // Distributive trick: k * a + k * b where a + b = 100
                                const k = randInt(12, 48), a = randInt(23, 77), b = 100 - a;
                                const ans = k * 100;
                                return { key: `g5u1b:d:${k}:${a}`, promptHtml: `${k} × ${a} + ${k} × ${b} =`, promptNote: "試試用乘法分配律巧算！", inputType: "number", answer: ans, answerDisplay: `${ans}`, explain: `${k} × (${a} + ${b}) = ${k} × 100 = ${ans}` };
                            }
                            const a = randInt(12, 35), b = randInt(4, 15), c = randInt(3, 9), d = randInt(2, 6);
                            const ans = (a + b) * c - d * c;
                            return { key: `g5u1b:m:${a}:${b}:${c}:${d}`, promptHtml: `(${a} + ${b}) × ${c} − ${d * c} =`, inputType: "number", answer: ans, answerDisplay: `${ans}` };
                        }
                        const k = randInt(11, 35), x = randInt(15, 65), b = 100 - x;
                        return {
                            key: `g5u1a:${k}:${x}`,
                            promptHtml: `${k} × ${blankBoxHtml()} + ${k} × ${b} = ${k * 100}`,
                            promptNote: "利用乘法分配律反推 □",
                            inputType: "number",
                            answer: x,
                            answerDisplay: `${x}`,
                            explain: `□ + ${b} = 100，所以 □ = ${x}`
                        };
                    }
                },
                {
                    id: "g5-u2",
                    code: "5-2",
                    title: "因數、倍數與約分擴分",
                    desc: "求最大公因數與最小公倍數，打好異分母通分基礎。",
                    basicDesc: "求兩數的最大公因數與最小公倍數",
                    advDesc: "等值分數擴分／約分挖空填空",
                    generate(stage) {
                        if (stage === "basic") {
                            const g = pick([2, 3, 4, 5, 6, 8, 9, 12]);
                            const m1 = pick([2, 3, 4, 5, 7]), m2 = pick([3, 5, 7, 8, 9].filter(x => gcd(x, m1) === 1));
                            const a = g * m1, b = g * m2;
                            return {
                                key: `g5u2b:${a}:${b}`,
                                promptHtml: `求 <strong>${a}</strong> 和 <strong>${b}</strong> 的最大公因數與最小公倍數`,
                                inputType: "pair",
                                labels: ["最大公因數", "最小公倍數"],
                                answers: [g, lcm(a, b)],
                                answerDisplay: `最大公因數 ${g}、最小公倍數 ${lcm(a, b)}`,
                                explain: `兩數同除以 ${g} 得 ${m1} 與 ${m2}（互質）`
                            };
                        }
                        const d = pick([3, 4, 5, 6, 7, 8, 9, 12]);
                        const n = randInt(1, d - 1);
                        const r = reduceFrac(n, d);
                        const k = randInt(3, 9);
                        const hideNum = Math.random() < 0.5;
                        return {
                            key: `g5u2a:${r.num}:${r.den}:${k}:${hideNum}`,
                            promptHtml: hideNum
                                ? `${fracHtml(r.num, r.den)} = ${fracHtml("□", r.den * k)}`
                                : `${fracHtml(r.num, r.den)} = ${fracHtml(r.num * k, "□")}`,
                            promptNote: "利用擴分算出 □ 裡的數字",
                            inputType: "number",
                            answer: hideNum ? r.num * k : r.den * k,
                            answerDisplay: `${hideNum ? r.num * k : r.den * k}`,
                            explain: `分子與分母同乘以 ${k}`
                        };
                    }
                },
                {
                    id: "g5-u3",
                    code: "5-3",
                    title: "異分母分數加減",
                    desc: "小五最常考核心！通分後加減，答案務必約分到最簡。",
                    basicDesc: "異分母分數加減（含帶分數）",
                    advDesc: "異分母分數挖空逆推（□ − 5/6 = 1/4）",
                    generate(stage) {
                        const pairs = [[2,3],[2,5],[3,4],[3,5],[3,8],[4,5],[4,6],[5,6],[6,8],[6,9],[4,10],[6,10],[8,12]];
                        const [d1, d2] = pick(pairs);
                        const isAdd = Math.random() < 0.5;
                        const w1 = Math.random() < 0.4 ? randInt(1, 3) : 0;
                        const w2 = isAdd ? (Math.random() < 0.4 ? randInt(1, 2) : 0) : (w1 > 1 ? randInt(0, w1 - 1) : 0);
                        let n1 = randInt(1, d1 - 1), n2 = randInt(1, d2 - 1);
                        let val1 = w1 * d1 + n1, val2 = w2 * d2 + n2;
                        // Ensure val1/d1 > val2/d2 when subtracting
                        if (!isAdd && val1 * d2 <= val2 * d1) {
                            const wFix = Math.ceil((val2 * d1) / (d2 * d1)) + 1;
                            val1 = wFix * d1 + n1;
                        }
                        const cw1 = Math.floor(val1 / d1), cn1 = val1 % d1 || 1;
                        const cw2 = Math.floor(val2 / d2), cn2 = val2 % d2 || 1;
                        const f1 = reduceFrac(cw1 * d1 + cn1, d1), f2 = reduceFrac(cw2 * d2 + cn2, d2);
                        const ansNum = isAdd ? f1.num * f2.den + f2.num * f1.den : f1.num * f2.den - f2.num * f1.den;
                        const ansDen = f1.den * f2.den;
                        const ans = reduceFrac(ansNum, ansDen);
                        const op = isAdd ? "+" : "−";
                        const html1 = fracHtml(f1.num % f1.den || f1.num, f1.den, f1.num > f1.den ? Math.floor(f1.num / f1.den) : 0);
                        const html2 = fracHtml(f2.num % f2.den || f2.num, f2.den, f2.num > f2.den ? Math.floor(f2.num / f2.den) : 0);
                        if (stage === "basic") {
                            return {
                                key: `g5u3b:${op}:${f1.num}/${f1.den}:${f2.num}/${f2.den}`,
                                promptHtml: `${html1} ${op} ${html2} =`,
                                promptNote: "請先通分計算，答案必須約分到最簡分數",
                                inputType: "fraction",
                                num: ans.num, den: ans.den,
                                answerDisplay: fracText(ans.num, ans.den),
                                explain: `通分分母為 ${lcm(f1.den, f2.den)}，化簡得 ${fracText(ans.num, ans.den)}`
                            };
                        }
                        const aw = Math.floor(ans.num / ans.den), ar = ans.num % ans.den;
                        const rhsHtml = ar === 0 ? `${aw}` : fracHtml(ar, ans.den, aw);
                        return {
                            key: `g5u3a:${op}:${f1.num}/${f1.den}:${f2.num}/${f2.den}`,
                            promptHtml: `${blankBoxHtml()} ${op} ${html2} = ${rhsHtml}`,
                            promptNote: "逆推 □ 的值（答案必須約分到最簡分數）",
                            inputType: "fraction",
                            num: f1.num, den: f1.den,
                            answerDisplay: fracText(f1.num, f1.den),
                            explain: `□ = ${fracText(f1.num, f1.den)}`
                        };
                    }
                },
                {
                    id: "g5-u4",
                    code: "5-4",
                    title: "分數的乘法",
                    desc: "分子乘分子、分母乘分母，先交叉約分算得又快又準！",
                    basicDesc: "分數 × 分數（含帶分數乘法）",
                    advDesc: "分數乘法挖空逆推",
                    generate(stage) {
                        const d1 = pick([3, 4, 5, 6, 8, 9, 10, 12]), d2 = pick([3, 4, 5, 6, 8, 9, 10]);
                        const w1 = Math.random() < 0.35 ? randInt(1, 2) : 0;
                        const n1 = randInt(1, d1 - 1), n2 = randInt(1, d2 - 1);
                        const f1 = reduceFrac(w1 * d1 + n1, d1), f2 = reduceFrac(n2, d2);
                        const ans = reduceFrac(f1.num * f2.num, f1.den * f2.den);
                        const html1 = fracHtml(f1.num % f1.den || f1.num, f1.den, f1.num > f1.den ? Math.floor(f1.num / f1.den) : 0);
                        const html2 = fracHtml(f2.num, f2.den);
                        if (stage === "basic") {
                            return {
                                key: `g5u4b:${f1.num}/${f1.den}:${f2.num}/${f2.den}`,
                                promptHtml: `${html1} × ${html2} =`,
                                promptNote: "先交叉約分更好算！答案須為最簡分數",
                                inputType: "fraction",
                                num: ans.num, den: ans.den,
                                answerDisplay: fracText(ans.num, ans.den)
                            };
                        }
                        const aw = Math.floor(ans.num / ans.den), ar = ans.num % ans.den;
                        const rhs = ar === 0 ? `${aw}` : fracHtml(ar, ans.den, aw);
                        return {
                            key: `g5u4a:${f1.num}/${f1.den}:${f2.num}/${f2.den}`,
                            promptHtml: `${html1} × ${blankBoxHtml()} = ${rhs}`,
                            promptNote: "逆推 □ 的最簡分數",
                            inputType: "fraction",
                            num: f2.num, den: f2.den,
                            answerDisplay: fracText(f2.num, f2.den)
                        };
                    }
                },
                {
                    id: "g5-u5",
                    code: "5-5",
                    title: "分數 ÷ 整數",
                    desc: "把分數平分成整數份（分母乘以除數，記得約分！）。",
                    basicDesc: "真分數與帶分數 ÷ 整數",
                    advDesc: "分數除以整數挖空逆推",
                    generate(stage) {
                        const d = pick([3, 4, 5, 6, 7, 8, 9, 10]);
                        const w = Math.random() < 0.4 ? randInt(1, 3) : 0;
                        const n = randInt(1, d - 1);
                        const k = randInt(2, 6);
                        const f = reduceFrac(w * d + n, d);
                        const ans = reduceFrac(f.num, f.den * k);
                        const html1 = fracHtml(f.num % f.den || f.num, f.den, f.num > f.den ? Math.floor(f.num / f.den) : 0);
                        if (stage === "basic") {
                            return {
                                key: `g5u5b:${f.num}/${f.den}:${k}`,
                                promptHtml: `${html1} ÷ ${k} =`,
                                promptNote: "答案必須約分到最簡分數",
                                inputType: "fraction",
                                num: ans.num, den: ans.den,
                                answerDisplay: fracText(ans.num, ans.den)
                            };
                        }
                        const rhs = ans.den === 1 ? `${ans.num}` : fracHtml(ans.num % ans.den, ans.den, Math.floor(ans.num / ans.den));
                        return {
                            key: `g5u5a:${f.num}/${f.den}:${k}`,
                            promptHtml: `${html1} ÷ ${blankBoxHtml()} = ${rhs}`,
                            promptNote: "算出 □ 裡的整數",
                            inputType: "number",
                            answer: k,
                            answerDisplay: `${k}`
                        };
                    }
                },
                {
                    id: "g5-u6",
                    code: "5-6",
                    title: "小數的乘法",
                    desc: "小數 × 小數，重點訓練乘積的小數點位數判斷。",
                    basicDesc: "一位／二位小數 × 一位小數",
                    advDesc: "小數乘法挖空逆推與積的小數點推算",
                    generate(stage) {
                        const a10 = randInt(12, 95), b10 = randInt(2, 48);
                        const isTwoDec = Math.random() < 0.4;
                        const a = isTwoDec ? a10 / 100 : a10 / 10;
                        const b = b10 / 10;
                        const ans = roundDec(a * b, 4);
                        if (stage === "basic") {
                            return { key: `g5u6b:${a}:${b}`, promptHtml: `${fmtDec(a)} × ${fmtDec(b)} =`, inputType: "number", answer: ans, answerDisplay: fmtDec(ans) };
                        }
                        return {
                            key: `g5u6a:${a}:${b}`,
                            promptHtml: `${blankBoxHtml()} × ${fmtDec(b)} = ${fmtDec(ans)}`,
                            promptNote: "注意小數點位數，逆推 □",
                            inputType: "number",
                            answer: a,
                            answerDisplay: fmtDec(a)
                        };
                    }
                },
                {
                    id: "g5-u7",
                    code: "5-7",
                    title: "整數／小數 ÷ 整數",
                    desc: "直式除法除到小數點後、補 0 繼續除直到除盡。",
                    basicDesc: "整數或小數 ÷ 整數（皆可除盡）",
                    advDesc: "補 0 商中間有 0 與除法挖空逆推",
                    generate(stage) {
                        const d = pick([2, 4, 5, 8, 12, 16, 25]);
                        const q100 = stage === "basic" ? randInt(12, 85) * 10 : randInt(105, 408);
                        const q = roundDec(q100 / 100, 3);
                        const dividend = roundDec(q * d, 3);
                        if (stage === "basic") {
                            return { key: `g5u7b:${dividend}:${d}`, promptHtml: `${fmtDec(dividend)} ÷ ${d} =`, promptNote: "請除到除盡（小數）", inputType: "number", answer: q, answerDisplay: fmtDec(q) };
                        }
                        if (Math.random() < 0.5) {
                            return { key: `g5u7a:d:${dividend}:${d}`, promptHtml: `${fmtDec(dividend)} ÷ ${d} =`, promptNote: "小心小數點與商補 0！", inputType: "number", answer: q, answerDisplay: fmtDec(q) };
                        }
                        return { key: `g5u7a:r:${dividend}:${d}`, promptHtml: `${blankBoxHtml()} ÷ ${d} = ${fmtDec(q)}`, promptNote: "逆推被除數", inputType: "number", answer: dividend, answerDisplay: fmtDec(dividend) };
                    }
                },
                {
                    id: "g5-u8",
                    code: "5-8",
                    title: "分數・小數・百分率互化",
                    desc: "熟悉常見百分率（如 3/8 = 37.5%、3/4 = 75%）快速換算。",
                    basicDesc: "分數／小數 化為 百分率 (%)",
                    advDesc: "百分率化為最簡分數",
                    generate(stage) {
                        const table = [
                            [1,2,50],[1,4,25],[3,4,75],[1,5,20],[2,5,40],[3,5,60],[4,5,80],
                            [1,8,12.5],[3,8,37.5],[5,8,62.5],[7,8,87.5],[1,10,10],[3,10,30],[7,10,70],
                            [1,20,5],[3,20,15],[7,20,35],[9,20,45],[11,20,55],[13,20,65],[3,25,12],[6,25,24],[9,25,36],[17,25,68]
                        ];
                        const [n, d, pct] = pick(table);
                        if (stage === "basic") {
                            return {
                                key: `g5u8b:${n}/${d}`,
                                promptHtml: `${fracHtml(n, d)} 化成百分率是`,
                                unitSuffix: "%",
                                inputType: "number",
                                answer: pct,
                                answerDisplay: `${pct}%`,
                                explain: `${n} ÷ ${d} = ${fmtDec(pct / 100)} = ${pct}%`
                            };
                        }
                        return {
                            key: `g5u8a:${pct}`,
                            promptHtml: `${pct}% 化成最簡分數是`,
                            promptNote: "必須約分到最簡分數",
                            inputType: "fraction",
                            num: n, den: d,
                            answerDisplay: fracText(n, d),
                            explain: `${pct}% = ${pct}/100 = ${fracText(n, d)}`
                        };
                    }
                },
                {
                    id: "g5-u9",
                    code: "5-9",
                    title: "單位換算（公噸・公頃公畝・時間乘除）",
                    desc: "1 公噸 = 1000 公斤、1 公頃 = 100 公畝 = 10000 平方公尺。",
                    basicDesc: "公噸↔公斤、公頃↔公畝↔平方公尺換算",
                    advDesc: "時間乘除計算（複名數 × 整數）",
                    generate(stage) {
                        if (stage === "basic") {
                            const kind = randInt(0, 2);
                            if (kind === 0) {
                                const t = randInt(12, 85) / 10;
                                return { key: `g5u9b:t:${t}`, promptHtml: `${fmtDec(t)} 公噸 =`, unitSuffix: "公斤", inputType: "number", answer: roundDec(t * 1000), answerDisplay: `${roundDec(t * 1000)} 公斤` };
                            } else if (kind === 1) {
                                const ha = randInt(15, 75) / 10;
                                return { key: `g5u9b:ha:${ha}`, promptHtml: `${fmtDec(ha)} 公頃 =`, unitSuffix: "公畝", inputType: "number", answer: roundDec(ha * 100), answerDisplay: `${roundDec(ha * 100)} 公畝` };
                            } else {
                                const a = randInt(12, 95);
                                return { key: `g5u9b:a:${a}`, promptHtml: `${a} 公畝 =`, unitSuffix: "平方公尺", inputType: "number", answer: a * 100, answerDisplay: `${a * 100} 平方公尺` };
                            }
                        }
                        const h = randInt(1, 3), m = randInt(15, 48), k = randInt(2, 5);
                        const tot = (h * 60 + m) * k;
                        const ah = Math.floor(tot / 60), am = tot % 60;
                        return {
                            key: `g5u9a:tm:${h}:${m}:${k}`,
                            promptHtml: `(${h} 時 ${m} 分) × ${k} =`,
                            promptNote: "記得把滿 60 分進位成 1 時喔！",
                            inputType: "pair",
                            labels: ["時", "分"],
                            answers: [ah, am],
                            answerDisplay: `${ah} 時 ${am} 分`
                        };
                    }
                }
            ]
        },
        {
            id: "g6",
            shortName: "六年級",
            title: "六年級・分數除法、小數除法與比值",
            badge: "G6",
            color: "violet",
            units: [
                {
                    id: "g6-u1",
                    code: "6-1",
                    title: "短除法求 GCD 與 LCM",
                    desc: "熟悉 20 以內質數與短除法，快速求最大公因數與最小公倍數。",
                    basicDesc: "兩數短除法求最大公因數、最小公倍數",
                    advDesc: "較大數與三步驟短除法挑戰",
                    generate(stage) {
                        const g = stage === "basic" ? pick([4, 6, 8, 9, 12, 15]) : pick([12, 14, 15, 16, 18, 24]);
                        const coprimes = [[2,3],[2,5],[3,4],[3,5],[4,5],[3,7],[5,6],[4,7]];
                        const [m1, m2] = pick(coprimes);
                        const a = g * m1, b = g * m2;
                        return {
                            key: `g6u1:${stage}:${a}:${b}`,
                            promptHtml: `用短除法求 <strong>${a}</strong> 和 <strong>${b}</strong> 的最大公因數與最小公倍數`,
                            inputType: "pair",
                            labels: ["最大公因數", "最小公倍數"],
                            answers: [g, lcm(a, b)],
                            answerDisplay: `最大公因數 ${g}、最小公倍數 ${lcm(a, b)}`,
                            explain: `${a} = ${g}×${m1}，${b} = ${g}×${m2}`
                        };
                    }
                },
                {
                    id: "g6-u2",
                    code: "6-2",
                    title: "分數的除法",
                    desc: "除以一個分數等於乘以它的倒數，記得先約分！",
                    basicDesc: "整數／分數 ÷ 分數（含帶分數）",
                    advDesc: "分數除法未知數挖空（3/4 ÷ □ = 9/8）",
                    generate(stage) {
                        const d1 = pick([3, 4, 5, 6, 8, 9, 10]), d2 = pick([3, 4, 5, 6, 8, 9]);
                        const w1 = Math.random() < 0.35 ? randInt(1, 2) : 0;
                        const n1 = randInt(1, d1 - 1), n2 = randInt(1, d2 - 1);
                        const f1 = reduceFrac(w1 * d1 + n1, d1), f2 = reduceFrac(n2, d2);
                        const ans = reduceFrac(f1.num * f2.den, f1.den * f2.num);
                        const html1 = fracHtml(f1.num % f1.den || f1.num, f1.den, f1.num > f1.den ? Math.floor(f1.num / f1.den) : 0);
                        const html2 = fracHtml(f2.num, f2.den);
                        if (stage === "basic") {
                            return {
                                key: `g6u2b:${f1.num}/${f1.den}:${f2.num}/${f2.den}`,
                                promptHtml: `${html1} ÷ ${html2} =`,
                                promptNote: "除以分數 = 乘以倒數，答案須約分到最簡",
                                inputType: "fraction",
                                num: ans.num, den: ans.den,
                                answerDisplay: fracText(ans.num, ans.den)
                            };
                        }
                        const aw = Math.floor(ans.num / ans.den), ar = ans.num % ans.den;
                        const rhs = ar === 0 ? `${aw}` : fracHtml(ar, ans.den, aw);
                        return {
                            key: `g6u2a:${f1.num}/${f1.den}:${f2.num}/${f2.den}`,
                            promptHtml: `${html1} ÷ ${blankBoxHtml()} = ${rhs}`,
                            promptNote: "逆推除數 □（最簡分數）",
                            inputType: "fraction",
                            num: f2.num, den: f2.den,
                            answerDisplay: fracText(f2.num, f2.den)
                        };
                    }
                },
                {
                    id: "g6-u3",
                    code: "6-3",
                    title: "小數的除法（除數為小數）",
                    desc: "小六大魔王！除數與被除數同移小數點、補 0 除盡。",
                    basicDesc: "整數／小數 ÷ 一位或二位小數（除盡）",
                    advDesc: "小數除法未知數挖空（□ ÷ 0.15 = 12）",
                    generate(stage) {
                        const dChoices = [0.2, 0.4, 0.5, 0.6, 0.8, 1.2, 1.5, 2.5, 0.15, 0.25, 0.35, 0.75];
                        const d = pick(dChoices);
                        const q = stage === "basic" ? pick([2, 3, 4, 5, 6, 8, 12, 14, 15, 1.2, 1.5, 2.4, 3.2, 4.5])
                            : pick([1.6, 2.8, 3.5, 4.2, 6.4, 12, 16, 24]);
                        const dividend = roundDec(d * q, 4);
                        if (stage === "basic") {
                            return {
                                key: `g6u3b:${dividend}:${d}`,
                                promptHtml: `${fmtDec(dividend)} ÷ ${fmtDec(d)} =`,
                                promptNote: "先把除數移成整數再除喔！",
                                inputType: "number",
                                answer: q,
                                answerDisplay: fmtDec(q)
                            };
                        }
                        return {
                            key: `g6u3a:${dividend}:${d}`,
                            promptHtml: `${blankBoxHtml()} ÷ ${fmtDec(d)} = ${fmtDec(q)}`,
                            promptNote: "逆推被除數 □",
                            inputType: "number",
                            answer: dividend,
                            answerDisplay: fmtDec(dividend),
                            explain: `${fmtDec(d)} × ${fmtDec(q)} = ${fmtDec(dividend)}`
                        };
                    }
                },
                {
                    id: "g6-u4",
                    code: "6-4",
                    title: "分數與小數四則混合",
                    desc: "分數與小數混合運算，靈活互化並遵守四則順序。",
                    basicDesc: "分數與小數加減乘混合（結果填最簡分數）",
                    advDesc: "含括號的分數小數綜合計算",
                    generate(stage) {
                        const decFrac = [[0.5,1,2],[0.25,1,4],[0.75,3,4],[0.2,1,5],[0.4,2,5],[0.6,3,5],[0.8,4,5],[1.5,3,2],[1.25,5,4]];
                        const [dec, dn, dd] = pick(decFrac);
                        const d2 = pick([3, 4, 5, 6, 8]);
                        const n2 = randInt(1, d2 - 1);
                        const f2 = reduceFrac(n2, d2);
                        if (stage === "basic") {
                            const isMul = Math.random() < 0.5;
                            const ans = isMul
                                ? reduceFrac(dn * f2.num, dd * f2.den)
                                : reduceFrac(dn * f2.den + f2.num * dd, dd * f2.den);
                            const op = isMul ? "×" : "+";
                            return {
                                key: `g6u4b:${dec}:${op}:${f2.num}/${f2.den}`,
                                promptHtml: `${fmtDec(dec)} ${op} ${fracHtml(f2.num, f2.den)} =`,
                                promptNote: "請化成分數計算，答案填最簡分數",
                                inputType: "fraction",
                                num: ans.num, den: ans.den,
                                answerDisplay: fracText(ans.num, ans.den)
                            };
                        }
                        const k = randInt(2, 5);
                        // (dec + f2) * k
                        const sumF = reduceFrac(dn * f2.den + f2.num * dd, dd * f2.den);
                        const ans = reduceFrac(sumF.num * k, sumF.den);
                        return {
                            key: `g6u4a:${dec}:${f2.num}/${f2.den}:${k}`,
                            promptHtml: `(${fmtDec(dec)} + ${fracHtml(f2.num, f2.den)}) × ${k} =`,
                            promptNote: "括號內先化成分數相加，再乘整數（填最簡分數）",
                            inputType: "fraction",
                            num: ans.num, den: ans.den,
                            answerDisplay: fracText(ans.num, ans.den)
                        };
                    }
                },
                {
                    id: "g6-u5",
                    code: "6-5",
                    title: "比、最簡整數比與比例式",
                    desc: "化為最簡整數比（前項後項互質）與解比例式 □。",
                    basicDesc: "化為最簡整數比",
                    advDesc: "比例式未知數挖空（3 : 4 = □ : 20）",
                    generate(stage) {
                        const coprimes = [[2,3],[3,4],[3,5],[4,5],[5,6],[2,7],[3,8],[5,8],[4,9],[5,7]];
                        const [a, b] = pick(coprimes);
                        const k = randInt(3, 9);
                        if (stage === "basic") {
                            return {
                                key: `g6u5b:${a*k}:${b*k}`,
                                promptHtml: `把 <strong>${a * k} : ${b * k}</strong> 化成最簡整數比`,
                                promptNote: "兩數必須互質（不能再約分）",
                                inputType: "ratio",
                                a, b,
                                answerDisplay: `${a} : ${b}`,
                                explain: `前後項同除以最大公因數 ${k}`
                            };
                        }
                        const hideFirst = Math.random() < 0.5;
                        return {
                            key: `g6u5a:${a}:${b}:${k}:${hideFirst}`,
                            promptHtml: hideFirst
                                ? `${a} : ${b} = ${blankBoxHtml()} : ${b * k}`
                                : `${a} : ${b} = ${a * k} : ${blankBoxHtml()}`,
                            promptNote: "算出比例式中 □ 的值",
                            inputType: "number",
                            answer: hideFirst ? a * k : b * k,
                            answerDisplay: `${hideFirst ? a * k : b * k}`,
                            explain: `前後項同時放大 ${k} 倍`
                        };
                    }
                },
                {
                    id: "g6-u6",
                    code: "6-6",
                    title: "單位換算（體積・容量・面積綜合）",
                    desc: "1 立方公尺 = 1000 公升、1 公升 = 1000 立方公分。",
                    basicDesc: "立方公尺↔公升↔立方公分換算",
                    advDesc: "小數體積與面積進階綜合換算",
                    generate(stage) {
                        const kind = randInt(0, 2);
                        if (kind === 0) {
                            const m3 = stage === "basic" ? randInt(2, 9) : randInt(12, 48) / 10;
                            return { key: `g6u6:m3l:${m3}`, promptHtml: `${fmtDec(m3)} 立方公尺 =`, unitSuffix: "公升", inputType: "number", answer: roundDec(m3 * 1000), answerDisplay: `${roundDec(m3 * 1000)} 公升`, explain: `1 立方公尺 = 1000 公升` };
                        } else if (kind === 1) {
                            const l = stage === "basic" ? randInt(2, 15) : randInt(15, 65) / 10;
                            return { key: `g6u6:lcm3:${l}`, promptHtml: `${fmtDec(l)} 公升 =`, unitSuffix: "立方公分", inputType: "number", answer: roundDec(l * 1000), answerDisplay: `${roundDec(l * 1000)} 立方公分`, explain: `1 公升 = 1000 立方公分` };
                        } else {
                            const cm3 = stage === "basic" ? randInt(2, 9) * 1000 : randInt(12, 85) * 100;
                            return { key: `g6u6:cm3l:${cm3}`, promptHtml: `${cm3} 立方公分 =`, unitSuffix: "公升", inputType: "number", answer: roundDec(cm3 / 1000), answerDisplay: `${fmtDec(cm3 / 1000)} 公升`, explain: `${cm3} ÷ 1000 = ${fmtDec(cm3 / 1000)}` };
                        }
                    }
                }
            ]
        }
    ];

    // ==================== HELPER LOOKUPS ====================
    function findUnit(unitId) {
        for (const g of GRADES) {
            for (const u of g.units) {
                if (u.id === unitId) return { grade: g, unit: u };
            }
        }
        return null;
    }

    function generateQuiz(unitId, stage = "basic", count = 10) {
        const found = findUnit(unitId);
        if (!found) return [];
        const list = [];
        const seen = new Set();
        let guard = 0;
        while (list.length < count && guard < 250) {
            guard++;
            const q = found.unit.generate(stage);
            if (!q || seen.has(q.key)) continue;
            seen.add(q.key);
            list.push({ ...q, id: `${unitId}_${stage}_${list.length}_${Math.random().toString(36).slice(2, 6)}` });
        }
        return list;
    }

    // ==================== STRICT GRADER ====================
    function normalizeNumStr(raw) {
        if (raw === null || raw === undefined) return "";
        return String(raw)
            .trim()
            .replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
            .replace(/[．。]/g, ".")
            .replace(/[－—–]/g, "-")
            .replace(/[,，\s]+/g, "");
    }

    function gradeQuestion(q, input) {
        if (!input) return { correct: false, status: "blank" };

        if (q.inputType === "number") {
            const s = normalizeNumStr(input.value);
            if (!s) return { correct: false, status: "blank" };
            const val = Number(s);
            if (Number.isNaN(val)) return { correct: false, status: "wrong" };
            const ok = Math.abs(val - q.answer) < 1e-6;
            return { correct: ok, status: ok ? "correct" : "wrong" };
        }

        if (q.inputType === "remainder") {
            const qs = normalizeNumStr(input.q);
            const rs = normalizeNumStr(input.r);
            if (!qs) return { correct: false, status: "blank" };
            const qv = Number(qs);
            const rv = rs === "" ? 0 : Number(rs);
            if (Number.isNaN(qv) || Number.isNaN(rv)) return { correct: false, status: "wrong" };
            const ok = qv === q.q && rv === q.r;
            return { correct: ok, status: ok ? "correct" : "wrong" };
        }

        if (q.inputType === "fraction") {
            const ws = normalizeNumStr(input.whole);
            const ns = normalizeNumStr(input.num);
            const ds = normalizeNumStr(input.den);
            if (!ws && !ns && !ds) return { correct: false, status: "blank" };

            // Pure whole number entered (e.g. answer is 1 or 2)
            if (ws && !ns && !ds) {
                const wv = Number(ws);
                if (!Number.isInteger(wv) || wv < 0) return { correct: false, status: "wrong" };
                const ok = q.den === 1 && wv === q.num;
                return { correct: ok, status: ok ? "correct" : "wrong" };
            }

            if (!ns || !ds) return { correct: false, status: "wrong", message: "分子與分母都要填寫喔！" };
            const wv = ws ? Number(ws) : 0;
            const nv = Number(ns);
            const dv = Number(ds);
            if (!Number.isInteger(wv) || !Number.isInteger(nv) || !Number.isInteger(dv) || wv < 0 || nv < 0 || dv <= 0) {
                return { correct: false, status: "wrong" };
            }

            const totalNum = wv * dv + nv;
            const totalDen = dv;
            if (totalNum * q.den !== q.num * totalDen) {
                return { correct: false, status: "wrong" };
            }

            // Mathematically equal!
            if (wv > 0 && nv >= dv) {
                return { correct: false, status: "unreduced", message: "數值對了，但帶分數的分子比分母大，請再化簡喔！" };
            }

            // Units that do not require reduction yet (e.g. G4 4-4 same-denominator mixed fractions)
            if (q.requireReduced === false) {
                if (!q.expectedDen || dv === q.expectedDen || (nv > 0 && gcd(nv, dv) === 1)) {
                    return { correct: true, status: "correct" };
                }
                return { correct: false, status: "unreduced", message: `數值對了，分母請跟題目一樣填 ${q.expectedDen} 喔！` };
            }

            // Enforce Taiwan curriculum strictest simplest-form rule for upper grades:
            if (q.den === 1 && dv > 1) {
                return { correct: false, status: "unreduced", message: `數值對了，但這題可以約分成整數 ${q.num} 喔！` };
            }
            if (nv > 0 && gcd(nv, dv) > 1) {
                return { correct: false, status: "unreduced", message: "數值對了，但還沒約分到最簡分數喔！" };
            }
            return { correct: true, status: "correct" };
        }

        if (q.inputType === "ratio") {
            const as = normalizeNumStr(input.a);
            const bs = normalizeNumStr(input.b);
            if (!as && !bs) return { correct: false, status: "blank" };
            const av = Number(as), bv = Number(bs);
            if (!Number.isInteger(av) || !Number.isInteger(bv) || av <= 0 || bv <= 0) {
                return { correct: false, status: "wrong" };
            }
            if (av * q.b !== bv * q.a) return { correct: false, status: "wrong" };
            if (gcd(av, bv) > 1) {
                return { correct: false, status: "unreduced", message: "比值對了，但還沒化成最簡整數比喔！" };
            }
            return { correct: true, status: "correct" };
        }

        if (q.inputType === "vertical") {
            const vals = input.blanks || [];
            if (vals.every(v => !normalizeNumStr(v))) return { correct: false, status: "blank" };
            const ok = q.vertical.blanks.every((b, idx) => normalizeNumStr(vals[idx]) === b.digit);
            return { correct: ok, status: ok ? "correct" : "wrong" };
        }

        if (q.inputType === "pair") {
            const v0 = normalizeNumStr(input.v0);
            const v1 = normalizeNumStr(input.v1);
            if (!v0 && !v1) return { correct: false, status: "blank" };
            const n0 = Number(v0), n1 = Number(v1);
            if (Number.isNaN(n0) || Number.isNaN(n1)) return { correct: false, status: "wrong" };
            const ok = Math.abs(n0 - q.answers[0]) < 1e-6 && Math.abs(n1 - q.answers[1]) < 1e-6;
            return { correct: ok, status: ok ? "correct" : "wrong" };
        }

        return { correct: false, status: "wrong" };
    }

    window.MATH_GRADES = GRADES;
    window.findMathUnit = findUnit;
    window.generateMathQuiz = generateQuiz;
    window.gradeMathQuestion = gradeQuestion;
    window.mathFracHtml = fracHtml;
})();
