// Windows biriktiricisine RAW iş gönderir (docs/kilavuz/mimari.md §Yazdırma). Yalnız Windows'ta
// derlenir; başka üçüncü taraf yazıcı modülü kullanılmaz.
//   hamYaz(yaziciAdi: string, belgeAdi: string, veri: Buffer): void
#include <node_api.h>
#include <string>
#include <vector>
#ifdef _WIN32
#include <windows.h>
#include <winspool.h>
#endif

static std::u16string metinAl(napi_env env, napi_value v) {
  size_t boy = 0;
  napi_get_value_string_utf16(env, v, nullptr, 0, &boy);
  std::u16string s(boy, u'\0');
  napi_get_value_string_utf16(env, v, s.data(), boy + 1, &boy);
  return s;
}

static napi_value HamYaz(napi_env env, napi_callback_info info) {
  size_t argc = 3;
  napi_value argv[3];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  if (argc < 3) {
    napi_throw_type_error(env, nullptr, "hamYaz(yazici, belge, veri) bekleniyor");
    return nullptr;
  }
  std::u16string yazici = metinAl(env, argv[0]);
  std::u16string belge = metinAl(env, argv[1]);
  void* veri = nullptr;
  size_t boy = 0;
  if (napi_get_buffer_info(env, argv[2], &veri, &boy) != napi_ok) {
    napi_throw_type_error(env, nullptr, "veri Buffer olmalı");
    return nullptr;
  }
#ifdef _WIN32
  HANDLE h = nullptr;
  if (!OpenPrinterW(reinterpret_cast<LPWSTR>(yazici.data()), &h, nullptr)) {
    napi_throw_error(env, nullptr, "Yazıcı açılamadı");
    return nullptr;
  }
  DOC_INFO_1W di;
  di.pDocName = reinterpret_cast<LPWSTR>(belge.data());
  di.pOutputFile = nullptr;
  wchar_t tur[] = L"RAW";
  di.pDatatype = tur;
  bool tamam = false;
  if (StartDocPrinterW(h, 1, reinterpret_cast<LPBYTE>(&di))) {
    if (StartPagePrinter(h)) {
      DWORD yazilan = 0;
      tamam = WritePrinter(h, veri, static_cast<DWORD>(boy), &yazilan) && yazilan == boy;
      EndPagePrinter(h);
    }
    EndDocPrinter(h);
  }
  ClosePrinter(h);
  if (!tamam) {
    napi_throw_error(env, nullptr, "Yazıcıya yazılamadı");
    return nullptr;
  }
  return nullptr;
#else
  (void)yazici; (void)belge; (void)veri; (void)boy;
  napi_throw_error(env, nullptr, "Windows dışında desteklenmez");
  return nullptr;
#endif
}

static napi_value Init(napi_env env, napi_value exports) {
  napi_value fn;
  napi_create_function(env, "hamYaz", NAPI_AUTO_LENGTH, HamYaz, nullptr, &fn);
  napi_set_named_property(env, exports, "hamYaz", fn);
  return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
