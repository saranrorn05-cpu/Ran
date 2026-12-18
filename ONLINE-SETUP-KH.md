# K & C Store: ASUS និងអនឡាញ

ប្រើកូដដើមលើ branch `kc-stor-original-api-fix` សម្រាប់ទាំងពីរ។ មិនប្រើគណនីសាកល្បងរបស់ static Preview ជំនួសទេ។

## លើ ASUS

- បើក MySQL ដើម និងរត់ `start-local.ps1` ពីថតគម្រោង។ កុំកែ ឬ Reset មូលដ្ឋានទិន្នន័យដើម្បីសាក Login។
- បើក `http://127.0.0.1:8001/login`។ Admin ប្រើគណនីផ្ទាល់ខ្លួន រួចបើក `/dashboard`។ ផ្ទាំងកែតំណមេរៀននៅ `/dashboard/guides`។
- បើម៉ាស៊ីនមេមិនភ្ជាប់ MySQL សូមរត់ `CHECK-MYSQL.bat` ហើយមើលលទ្ធផលក្បែរ port 8001។

## លើអនឡាញ

1. ទុក MySQL នៅលើ ASUS ជាឯកជន។ ប្រើ MySQL 8.4 ថ្មីសម្រាប់ផ្ទៀងផ្ទាត់ ឬ MySQL អនឡាញដែលមានសិទ្ធិភ្ជាប់រួច។ កុំចម្លងគណនី ឬកម្ម៉ង់ពី ASUS មុនពេលពិនិត្យការបម្រុងទុក និងបញ្ជាក់វិធីផ្ទេរ។
2. ក្នុង Render Blueprint ជ្រើស repo នេះ និង branch `kc-stor-original-api-fix`។ ជ្រើសឯកសារ `render.kc-store.yaml` ជំនួសឯកសារ `render.yaml` ចាស់។ ឯកសារនេះបង្កើតសេវាគេហទំព័រ មិនបង្កើត MySQL ឲ្យដោយស្វ័យប្រវត្តិទេ។
3. បញ្ចូល `MYSQL_HOST`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD` ក្នុង Render ដោយផ្ទាល់។ កុំផ្ញើក្នុងឆាត ឬបញ្ចូលក្នុង Git។ ប្រើបណ្ដាញឯកជន ឬ TLS; បើអ្នកផ្ដល់ MySQL តម្រូវ CA ដាក់ឯកសារ CA ក្នុង Render Secret Files ហើយកំណត់ផ្លូវវានៅ `MYSQL_SSL_CA`។ កំណត់ `PUBLIC_BASE_URL` ជា HTTPS របស់សេវា។
4. ចាប់ផ្ដើមសាក `/api/health` (ត្រូវឆ្លើយ 200 និង MySQL online) រួចសាក `/login` ជាមួយគណនីសាកពិតពី MySQL ថ្មី។ ផ្ទៀងផ្ទាត់ Logout, Customer និងសិទ្ធិ Admin នៅ `/dashboard`។ គណនីពី database ASUS មិនទៅតាមកូដទេ។
5. សម្រាប់ Register និង Google កំណត់សេវាផ្ញើ OTP (`MAIL_*`) និង Google OAuth (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`) ដោយផ្ទាល់ក្នុងម៉ាស៊ីនមេ។ Google callback ត្រូវជា HTTPS របស់សេវា បន្ថែម `/api/auth/google/callback`។ សាកពីគណនីដែលអនុញ្ញាតជាមុនសិន។ មិនចាំបាច់បើកការទូទាត់ពិតសម្រាប់តេស្តទេ។

ឯកសារផ្លូវការ៖ [Render Blueprint](https://render.com/docs/blueprint-spec) · [MySQL លើ Render](https://render.com/docs/deploy-mysql)
