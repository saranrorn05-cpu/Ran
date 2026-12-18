# K & C Store: គម្រោងដើមជាមួយការកែពី Preview

ប្រើតែ branch `kc-stor-original-api-fix`។ ទំព័រ Login, Logout និង Dashboard នៅតែប្រើ FastAPI និង MySQL ដើម មិនមានការចូលគណនីសាកល្បងដោយស្វ័យប្រវត្តិទេ។

- **លើ ASUS:** រត់គម្រោងតាម `start-local.ps1`។ បើក `http://127.0.0.1:8001/`។ ប្រើ `/login` សម្រាប់ចូលគណនី និង `/dashboard` សម្រាប់ Admin។
- **មេរៀន:** `/guides.html` មានមេរៀនគំរូ ៣០។ `/dashboard/guides` អនុញ្ញាតឲ្យ Admin កែតំណ YouTube។
- **មើលបញ្ជីស្តារ (មិនកែ MySQL):** `py -3 database/restore_preview_catalog.py`
- **អនុវត្តស្តារ:** `py -3 database/restore_preview_catalog.py --apply`។ វាមិនប៉ះគណនី កម្ម៉ង់ តម្លៃ ស្តុក ឬស្ថានភាពទំនិញដែលមានស្រាប់ទេ។ វាកែរូបគំរូចាស់ដែលស្គាល់ និងដាក់ធាតុថ្មីជា Inactive ដើម្បីឲ្យ Admin ផ្ទៀងផ្ទាត់មុនដាក់លក់។ រូបគំរូមិនមែនជារូបបញ្ជាក់ស្តុកពិតទេ។
- **មើលទំនិញសាកល្បងទាំង ៥៧:** ក្នុង MySQL សាកដាច់ដោយឡែក `kc_store_local_review` ឬ `kc_store_preview` ប្រើ `--apply --activate-samples` លើបញ្ជីថ្មី។ កុំប្រើក្នុងមូលដ្ឋានទិន្នន័យលក់ពិត។ សូមមើល `LOCAL-REVIEW-KH.md` សម្រាប់ការរត់ដោយបំបែកទិន្នន័យចាស់។
- **អនឡាញ:** កំណែដើមត្រូវការម៉ាស៊ីនមេ និង MySQL អនឡាញ។ សូមមើល `ONLINE-SETUP-KH.md`។ តំណ Preview បច្ចុប្បន្នមិនជំនួសគណនីពិតទេ។
