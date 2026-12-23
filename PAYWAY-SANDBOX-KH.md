# K&C Stor · ABA PayWay Sandbox

កំណែនេះផ្ដល់ QR តាមចំនួនបញ្ជាទិញពីម៉ាស៊ីនមេ។ វាពិនិត្យប្រតិបត្តិការជាមួយ ABA PayWay ហើយទទួលស្គាល់តែចំនួន រូបិយប័ណ្ណ និងលេខប្រតិបត្តិការដែលត្រូវគ្នា។ **កំណែនេះមិនភ្ជាប់គណនី Live ហើយមិនទទួលប្រាក់ពិតទេ។** លីង ABA PayWay ផ្ទាល់ខ្លួន និងរូប QR មិនអាចប្រើជំនួស API Key បានទេ។

## ដំឡើងឯកជនលើ ASUS ឬ staging

1. ចូល [ABA PayWay Sandbox](https://sandbox.payway.com.kh/) ដោយខ្លួនឯង ដើម្បីយក Sandbox Merchant ID និង Sandbox API Key។ កុំប្រើ Live API Key ក្នុងកំណែនេះ។
2. ប្រើ MySQL ដាច់ដោយឡែក ជាមួយឈ្មោះបញ្ចប់ដោយ `_sandbox`។ ប្រើគម្រោង Compose ដាច់ដោយឡែក (ឧ. `docker compose -p kc-payway-sandbox ...`) និងកុំ bind ច្រឡំទៅទិន្នន័យលក់ពិត។ បើ port 8001 ត្រូវបានប្រើ សូមផ្លាស់ប្ដូរ port staging មុនបើក ហាមផ្អាក production ដោយគ្រាន់តែសាកល្បង។
3. ដាក់តម្លៃខាងក្រោមនៅក្នុង `.env` លើម៉ាស៊ីន staging ឬ Environment Variables របស់ម៉ាស៊ីនមេ។ កុំផ្ញើក្នុងឆាត កុំដាក់ក្នុង JavaScript និងកុំ commit ទៅ GitHub។

```dotenv
MYSQL_DATABASE=kc_payway_sandbox
PAYWAY_SANDBOX_ENABLED=true
PAYWAY_SANDBOX_MERCHANT_ID=<Sandbox Merchant ID>
PAYWAY_SANDBOX_API_KEY=<Sandbox API Key>
```

4. Rebuild កម្មវិធី។ ប្រើគណនីអតិថិជន និងស្តុកសាកល្បងក្នុង MySQL ដាច់ដោយឡែក។ ក្នុង **Checkout → QR Payment** កម្មវិធីនឹងយក QR ពី ABA PayWay Sandbox។ នៅពេលចុច **ពិនិត្យការទូទាត់ជាមួយ PayWay** កូដផ្ទៀងផ្ទាត់ស្ថានភាពផ្ទាល់ជាមួយ PayWay។ កុំច្រឡំជាមួយ static Preview លើ ChatGPT Sites ដែលមិនដំណើរការ Backend នេះ។
5. បើសំណើ QR ឆ្លើយមិនច្បាស់ កុំបង្កើតការបញ្ជាទិញទីពីរភ្លាមៗ។ រក្សាលេខការបញ្ជាទិញ ពិនិត្យស្ថានភាព និងប្រៀបធៀបនៅផ្ទាំង PayWay Sandbox។

សម្រាប់ដំណើរការ Live ត្រូវការម៉ាស៊ីនមេ HTTPS ដែលអាចផ្ទៀងផ្ទាត់ជាមួយ ABA, គណនី Merchant ដែលមានសិទ្ធិ Live, ការតភ្ជាប់ callback របស់ PayWay, និងតេស្តលើការអស់ពេល ការទូទាត់យឺត ការសងប្រាក់ និងការទូទាត់ស្ទួន មុនបើកឲ្យអតិថិជនទូទាត់។ ការចុចលើប៊ូតុងមិនអាចកំណត់ថា «បង់រួច» ដោយខ្លួនឯងបានទេ។

ឯកសារផ្លូវការ៖ [ABA QR API](https://developer.payway.com.kh/aba-qr-api/overview) · [Check transaction](https://developer.payway.com.kh/ecommerce-checkout/check-transaction)
