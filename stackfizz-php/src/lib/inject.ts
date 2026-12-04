/**
 * PHP file passed to the site's php-cgi as auto_prepend_file (spike d). It adds the live-reload
 * script to full HTML pages only, and a "PHP error: Open log" bar after a fatal error.
 * Never touches JSON, downloads, redirects, XHR, HEAD, or responses with their own Content-Length.
 * STACKFIZZ_LOG_URL (process environment of php-cgi) is the editor link that opens this site's log.
 */
export const INJECT_PHP = `<?php
// Stackfizz PHP Server: live reload for local development. Generated; changes are overwritten.
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET' && !isset($_SERVER['HTTP_X_REQUESTED_WITH'])) {
    ob_start(static function (string $buffer, int $phase): string {
        if (!($phase & PHP_OUTPUT_HANDLER_FINAL)) return $buffer;
        $code = http_response_code();
        if ($code >= 300 && $code < 400) return $buffer;
        $type = (string) ini_get('default_mimetype');
        foreach (headers_list() as $h) {
            $parts = explode(':', $h, 2);
            $name = strtolower(trim($parts[0]));
            $value = trim($parts[1] ?? '');
            if ($name === 'content-type') $type = $value;
            if ($name === 'content-length') return $buffer;
            if ($name === 'content-disposition' && stripos($value, 'attachment') !== false) return $buffer;
        }
        if (stripos($type, 'text/html') !== 0) return $buffer;
        $tag = '<script src="/__stackfizz/client.js"></script>';
        $error = error_get_last();
        $url = getenv('STACKFIZZ_LOG_URL');
        if ($error && in_array($error['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true) && $url) {
            $tag .= '<div role="alert" style="position:fixed;left:0;right:0;bottom:0;z-index:2147483647;padding:10px 16px;'
                . 'font:14px/1.4 system-ui,sans-serif;background:#7a1d1d;color:#fff">PHP stopped with an error. '
                . 'Fix it and save: this page reloads by itself. <a style="color:#fff;font-weight:600" href="'
                . htmlspecialchars($url, ENT_QUOTES) . '">Open log</a></div>';
        }
        $at = strripos($buffer, '</body>');
        return $at === false ? $buffer . $tag : substr_replace($buffer, $tag, $at, 0);
    });
}
`;
