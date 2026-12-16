import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../frontend/index.html', import.meta.url), 'utf8');

// 合成データ。古い記録や外部から取り込んだ記録には meds が無いことがある。
const days = [
    { date: '01/01', fullDate: '2099-01-01', bowelConfirmedNone: true },
    { date: '01/02', fullDate: '2099-01-02', meds: null },
    { date: '01/03', fullDate: '2099-01-03', meds: { noon: true } },
];

function load() {
    const list = {};
    const details = {};
    const box = { classList: { remove() {} } };
    const ctx = vm.createContext({
        document: { getElementById: id => (id === 'saveConfirmation' ? box : id === 'saveConfirmationDetails' ? details : list) },
        updateLastStoolDisplay() {},
        currentLogs: [],
    });
    for (const [start, end] of [
        ['function escapeHtml(', 'function getPin('],
        ['function bowelStatus(', 'function captureLogForm('],
        ['function displayLogs(', 'function toDateInputValue('],
        ['function showSaveConfirmation(', 'function resetForm('],
        ['function buildPdfReportHtml(', '// 📄 履歴をPDFファイル'],
    ]) {
        vm.runInContext(html.slice(html.indexOf(start), html.indexOf(end)), ctx);
    }
    return { ctx, list, details };
}

test('meds が無い記録でも履歴は止まらず「記録なし」と出す', () => {
    const { ctx, list } = load();
    ctx.displayLogs(days);
    const meds = [...list.innerHTML.matchAll(/💊 薬: (.*?)<\/span>/g)].map(m => m[1]);
    assert.deepEqual(meds, ['記録なし', '記録なし', '昼']);
});

test('meds が無い記録でも印刷用レポートは止まらず「記録なし」と出す', () => {
    const { ctx } = load();
    const pdf = ctx.buildPdfReportHtml(days);
    const rows = [...pdf.matchAll(/<tr style=.*?<\/tr>/gs)].map(m => m[0]).filter(r => r.includes('<td '));
    assert.equal(rows.length, 3);
    assert.match(rows[0], /記録なし/);
    assert.match(rows[1], /記録なし/);
    assert.match(rows[2], />昼</);
});

test('meds が無い記録でも保存確認の要約は止まらない', () => {
    const { ctx, details } = load();
    ctx.showSaveConfirmation(days[0]);
    assert.match(details.textContent, /服薬：記録なし/);
});
