'use strict';
const get = id => document.getElementById(id);
const token = localStorage.getItem('of_access_token');
const headers = token ? {Authorization: 'Bearer ' + token} : {};
let lessons = [];
function report(message, error = false) {
    get('status').textContent = message;
    get('status').dataset.error = error;
}
function selected() {
    return lessons.find(item => item.id === get('lesson').value);
}
function showLesson() {
    const item = selected();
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
    get('preview').href = '/guides.html?lesson=' + encodeURIComponent(item?.id || '');
}
function fail(status) {
    return status === 401 ? 'សូមចូលគណនី Admin ជាមុន។'
        : status === 403 ? 'មានតែ Admin ដែលអាចកែតំណវីដេអូ។'
        : status === 422 ? 'សូមបញ្ចូលតំណវីដេអូ YouTube ត្រឹមត្រូវ។'
        : 'មិនអាចដំណើរការបាន។ សូមសាកម្តងទៀត។';
}
get('lesson').addEventListener('change', () => { showLesson(); report(''); });
get('editor').addEventListener('submit', async event => {
    event.preventDefault();
    const item = selected();
    if (!item) return;
    const fields = Array.from(get('editor').elements);
    const lines = id => get(id).value.split('\n').map(s => s.trim()).filter(Boolean);
    const update = {
        youtube_url: get('youtube').value.trim(), title: get('title').value.trim(),
        summary: get('summary').value.trim(), content: get('content').value.trim(),
        category_type: get('category').value, tags: lines('tags'), care_guidelines: lines('guidelines'),
    };
    fields.forEach(field => { field.disabled = true; });
    report('កំពុងរក្សាទុក…');
    try {
        const response = await fetch('/api/guides/' + encodeURIComponent(item.id) + '/video', {
            method: 'PUT',
            headers: {...headers, 'Content-Type': 'application/json'},
            body: JSON.stringify(update),
        });
        if (!response.ok) return report(fail(response.status), true);
        const result = await response.json();
        Object.assign(item, result.lesson, {video: result.video});
        get('lesson').selectedOptions[0].textContent = item.title;
        showLesson();
        report('បានរក្សាទុកមេរៀន។');
    } catch (_) {
        report(fail(0), true);
    } finally {
        fields.forEach(field => { field.disabled = false; });
    }
});
(async () => {
    report('កំពុងបើកបញ្ជីមេរៀន…');
    try {
        const response = await fetch('/api/guides/admin/video-editor', {headers, cache: 'no-store'});
        if (!response.ok) return report(fail(response.status), true);
        lessons = (await response.json()).guides;
        get('lesson').replaceChildren(...lessons.map(item => new Option(item.title, item.id)));
        get('editor').hidden = !lessons.length;
        showLesson();
        report(lessons.length ? '' : 'មិនទាន់មានមេរៀនទេ។');
    } catch (_) {
        report(fail(0), true);
    }
})();
