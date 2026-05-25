import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let url: string, method: string, headersObj: Record<string, string> = {}, bodyData: any = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      url = formData.get("_url") as string;
      method = formData.get("_method") as string;
      const headersStr = formData.get("_headers") as string;
      if (headersStr) headersObj = JSON.parse(headersStr);
      
      const outgoingFormData = new FormData();
      let hasData = false;
      formData.forEach((value, key) => {
        if (!key.startsWith("_")) {
          outgoingFormData.append(key, value);
          hasData = true;
        }
      });
      if (hasData) bodyData = outgoingFormData;
    } else {
      const json = await req.json();
      url = json.url;
      method = json.method;
      headersObj = json.headers || {};
      bodyData = json.body;
    }

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    const fetchOptions: RequestInit = {
      method: method || 'GET',
      headers: new Headers(headersObj),
    };

    if (method !== 'GET' && method !== 'HEAD' && bodyData) {
      fetchOptions.body = typeof bodyData === 'string' || bodyData instanceof FormData ? bodyData : JSON.stringify(bodyData);
    }

    const startTime = Date.now();
    const response = await fetch(url, fetchOptions);
    const time = Date.now() - startTime;

    const responseData = await response.text();
    let parsedData = responseData;

    try {
      if (responseData) {
        parsedData = JSON.parse(responseData);
      }
    } catch {
      // Keep as string if it's not valid JSON
    }

    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    const size = new TextEncoder().encode(responseData).length;

    return NextResponse.json({
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
      data: parsedData,
      time,
      size,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'An unknown error occurred during the request' },
      { status: 500 }
    );
  }
}
