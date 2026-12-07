export async function authenticatedFetch(url, method = 'GET', body = null) {
    const options = {
        method: method,
        headers: {
            'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : null,
    };

    try {
        const response = await fetch(url, options);

        if (!response.ok) {
            let errorDetail = '';
            try {
                // 获得具体的错误信息
                const errorData = await response.json();
                errorDetail = errorData.message || JSON.stringify(errorData);
            } catch {
                errorDetail = response.statusText;
            }
            throw new Error(`HTTP error! Status: ${response.status} - ${errorDetail}`);
        }

        return response.json();
    } catch (error) {
        throw new Error(`Fetch failed: ${error.message}`);
    }
}
