// Evidence for the Android smoke test (smoke_android.sh), never part of the game: preloaded into the app on the
// emulator, it writes who calls exit() to logcat, which the game's own log does not show.
#define _GNU_SOURCE
#include <android/log.h>
#include <dlfcn.h>
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>
#include <sys/prctl.h>
#include <unistd.h>
#include <unwind.h>

#define SAY(...) __android_log_print(ANDROID_LOG_ERROR, "exittrap", __VA_ARGS__)

static _Unwind_Reason_Code frame(struct _Unwind_Context *context, void *depth) {
    uintptr_t pc = _Unwind_GetIP(context);
    Dl_info info = {0};
    int number = (*(int *)depth)++;
    if (pc != 0 && dladdr((void *)pc, &info) != 0 && info.dli_fname != NULL)
        SAY("#%02d %s +0x%zx %s", number, info.dli_fname, (size_t)(pc - (uintptr_t)info.dli_fbase),
            info.dli_sname != NULL ? info.dli_sname : "");
    else
        // code made at run time (.NET) belongs to no library
        SAY("#%02d %p", number, (void *)pc);
    return number < 60 ? _URC_NO_REASON : _URC_END_OF_STACK;
}

// proof in the log that the trap is in place
__attribute__((constructor)) static void loaded(void) {
    __android_log_print(ANDROID_LOG_INFO, "exittrap", "loaded in %d", (int)getpid());
}

void exit(int status) {
    char name[17] = "";
    int depth = 0;
    prctl(PR_GET_NAME, name);
    SAY("exit(%d) on thread %d %s", status, (int)gettid(), name);
    _Unwind_Backtrace(frame, &depth);
    void (*real)(int) = (void (*)(int))dlsym(RTLD_NEXT, "exit");
    real(status);
    __builtin_unreachable();
}
