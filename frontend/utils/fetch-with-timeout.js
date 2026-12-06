// AbortController-based fetch with a timeout, used by browser-side probes.
// Kept self-contained so the frontend bundle does not depend on server code.

const timeoutError = (url, timeoutMs) => Object.assign(
    new Error(`Timed out after ${timeoutMs}ms: ${url}`),
    { name: 'AbortError' },
);

export async function fetchWithTimeout(url, init = {}) {
    const { timeoutMs = 5000, ...rest } = init;
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, timeoutMs);

    const callerSignal = rest.signal;
    if (callerSignal) {
        if (callerSignal.aborted) {
            controller.abort();
        } else {
            callerSignal.addEventListener('abort', () => controller.abort(), { once: true });
        }
    }

    try {
        return await fetch(url, { ...rest, signal: controller.signal });
    } catch (error) {
        if (timedOut && error?.name === 'AbortError') throw timeoutError(url, timeoutMs);
        throw error;
    } finally {
        clearTimeout(timer);
    }
}
