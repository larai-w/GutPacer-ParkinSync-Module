import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../frontend/index.html', import.meta.url), 'utf8');
const days = [
    { date: '01/01', fullDate: '2099-01-01', hasStool: true, bowel: { type: '普通' } },
    { date: '01/02', fullDate: '2099-01-02', bowelConfirmedNone: true },
    { date: '01/03', fullDate: '2099-01-03' },
].map(day => ({ ...day, meds: {} }));

test('history shared with care view and printable rows distinguish missing amount, confirmed absence and unrecorded', () => {
    const list = {};
    const ctx = vm.createContext({
        document: { getElementById: () => list },
        updateLastStoolDisplay() {},
        currentLogs: [],
    });
    for (const [start, end] of [
        ['function escapeHtml(', 'function getPin('],
        ['function bowelStatus(', 'function captureLogForm('],
        ['function displayLogs(', 'function toDateInputValue('],
        ['function buildPdfReportHtml(', '// 📄 履歴をPDFファイル'],
    ]) {
        vm.runInContext(html.slice(html.indexOf(start), html.indexOf(end)), ctx);
    }
    ctx.displayLogs(days);
    const history = [...list.innerHTML.matchAll(/💩 便: (.*?)<\/span>/g)].map(match => match[1]);
    const pdf = ctx.buildPdfReportHtml(days);
    const rows = [...pdf.matchAll(/<tr style=.*?<\/tr>/gs)].map(match => match[0]).filter(row => row.includes("<td "));
    assert.equal(rows.length, 3);
    assert.equal(history.length, 3);
    for (const display of [history, rows]) {
        assert.match(display[0], /あり.*量未記入.*普通/);
        assert.match(display[1], /なし（確認済み）/);
        assert.match(display[2], /未確認・記録なし/);
    }
});
