'use strict';
const get = id => document.getElementById(id);
const token = localStorage.getItem('of_access_token');
const headers = token ? {Authorization: 'Bearer ' + token} : {};
let lessons = [];
let creating = false;
function refreshList(id) {
    get('lesson').replaceChildren(...lessons.map(item =>
        new Option(item.title + (item.status === 'Archived' ? ' (បានដកចេញ)' : ''), item.id)));
    if (id) get('lesson').value = id;
    const item = selected();
    get('edit').disabled = get('visibility').disabled = !item;
    const archived = item?.status === 'Archived';
    get('visibility').textContent = archived ? 'ស្តារវិញ' : 'ដកមេរៀន';
    get('visibility').classList.toggle('danger', !archived);
    get('preview').href = item && !archived ? '/guides.html?lesson=' + encodeURIComponent(item.id) : '/guides.html';
}
function report(message, error = false) {
    get('status').textContent = message;
    get('status').dataset.error = error;
}
function selected() {
    return lessons.find(item => item.id === get('lesson').value);
}
function showLesson() {
    const item = creating ? null : selected();
    const id = item?.video?.id;
    const url = /^[A-Za-z0-9_-]{11}$/.test(id || '') ? 'https://www.youtube.com/watch?v=' + id : '';
    get('youtube').value = url;
    get('title').value = item?.title ?? '';
    get('category').value = item?.category_type === 'សត្វ' ? 'សត្វ' : 'ដំណាំ';
    get('summary').value = item?.summary ?? '';
    get('content').value = item?.content ?? '';
    get('tags').value = (item?.tags ?? []).join('\n');
    get('guidelines').value = (item?.care_guidelines ?? []).join('\n');
    get('current').hidden = !url;
    get('current').href = url;

}
function fail(status) {
    return status === 401 ? 'សូមចូលគណនី Admin ជាមុន។'
        : status === 403 ? 'មានតែ Admin ដែលអាចគ្រប់គ្រងមេរៀន។'
        : status === 422 ? 'សូមពិនិត្យចំណងជើង អត្ថបទ និងតំណ YouTube។'
        : 'មិនអាចដំណើរការបាន។ សូមសាកម្តងទៀត។';
}
get('lesson').addEventListener('change', () => { refreshList(get('lesson').value); get('editor').hidden = true; report(''); });
function openEditor(add) {
    creating = add;
    showLesson();
    get('editorTitle').textContent = add ? 'បន្ថែមមេរៀនថ្មី' : 'កែប្រែមេរៀន';
    get('editor').hidden = false;
    get('title').focus();
    report('');
}
get('add').addEventListener('click', () => openEditor(true));
get('edit').addEventListener('click', () => { if (selected()) openEditor(false); });
get('cancel').addEventListener('click', () => { get('editor').hidden = true; report(''); });
get('clearVideo').addEventListener('click', () => {
    get('youtube').value = '';
    get('current').hidden = true;
    report('ចុច «រក្សាទុកមេរៀន» ដើម្បីដកតំណ YouTube។');
});
function busy(pending) {
    for (const input of get('editor').elements) input.disabled = pending;
    for (const id of ['lesson', 'add', 'edit', 'visibility']) get(id).disabled = pending;
    if (!pending && !selected()) get('edit').disabled = get('visibility').disabled = true;
}
get('visibility').addEventListener('click', async () => {
    const item = selected();
    if (!item) return;
    const archived = item.status !== 'Archived';
    if (!window.confirm((archived ? 'ដកមេរៀននេះចេញពីបញ្ជីអ្នកអាន៖ ' : 'ស្តារមេរៀននេះវិញ៖ ') + item.title + '?')) return;
    busy(true);
    try {
        const response = await fetch('/api/guides/admin/video-editor/' + encodeURIComponent(item.id) + '/visibility', {
            method: 'PATCH', headers: {...headers, 'Content-Type': 'application/json'},
            body: JSON.stringify({archived}),
        });
        if (!response.ok) return report(fail(response.status), true);
        item.status = (await response.json()).status;
        get('editor').hidden = true;
        refreshList(item.id);
        report(archived ? 'បានដកមេរៀនចេញ។ អាចស្តារវិញបាន។' : 'បានស្តារមេរៀនវិញ។');
    } catch (_) { report(fail(0), true); } finally { busy(false); }
});
get('editor').addEventListener('submit', async event => {
    event.preventDefault();
    const item = selected();
    if (!creating && !item) return;
    const lines = id => get(id).value.split('\n').map(s => s.trim()).filter(Boolean);
    const update = {
        youtube_url: get('youtube').value.trim(), title: get('title').value.trim(),
        summary: get('summary').value.trim(), content: get('content').value.trim(),
        category_type: get('category').value, tags: lines('tags'), care_guidelines: lines('guidelines'),
    };
    busy(true);
    report('កំពុងរក្សាទុក…');
    try {
        const endpoint = creating ? '/api/guides/admin/video-editor' : '/api/guides/' + encodeURIComponent(item.id) + '/video';
        const response = await fetch(endpoint, {
            method: creating ? 'POST' : 'PUT',
            headers: {...headers, 'Content-Type': 'application/json'},
            body: JSON.stringify(update),
        });
        if (!response.ok) return report(fail(response.status), true);
        const result = await response.json();
        if (creating) lessons.unshift(result.lesson);
        else Object.assign(item, result.lesson, {video: result.video});
        creating = false;
        refreshList(result.lesson.id || item.id);
        showLesson();
        get('editorTitle').textContent = 'កែប្រែមេរៀន';
        report('បានរក្សាទុកមេរៀន។');
    } catch (_) {
        report(fail(0), true);
    } finally {
        busy(false);
    }
});
(async () => {
    report('កំពុងបើកបញ្ជីមេរៀន…');
    try {
        const response = await fetch('/api/guides/admin/video-editor', {headers, cache: 'no-store'});
        if (!response.ok) return report(fail(response.status), true);
        lessons = (await response.json()).guides;
        refreshList();
        get('controls').hidden = false;
        report(lessons.length ? '' : 'មិនទាន់មានមេរៀនទេ។');
    } catch (_) {
        report(fail(0), true);
    }
})();
