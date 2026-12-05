/**
 * Router for PHP's built-in server (php.exe -S): the same rules Caddy's php_fastcgi used, try_files
 * {path} {path}/index.php index.php, split at ".php". Returning false lets the built-in server run the
 * requested script (it sets PATH_INFO for /index.php/foo) or serve the file; anything else runs the
 * front controller with the original REQUEST_URI, as WordPress and Laravel expect.
 */
export const ROUTER_PHP = `<?php
// Stackfizz PHP Server router for local development. Generated; changes are overwritten.
$root = rtrim(str_replace('\\\\', '/', $_SERVER['DOCUMENT_ROOT']), '/');
$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
if (preg_match('#^(.+?\\.php)(/|$)#i', $path, $m)) {
    if (is_file($root . $m[1])) return false;
} elseif (stripos($path, '.php') !== false || str_contains($path, ':')) {
    // Windows opens index.php for "index.php." and "index.php::$DATA": never serve those as files (source code).
    http_response_code(404);
    return true;
}
// A file the built-in server sends as is: drop the live-reload buffer, or its tag would land after the file.
$asIs = static function (): bool {
    while (ob_get_level()) ob_end_clean();
    return false;
};
if ($path !== '/' && is_file($root . $path)) return $asIs();
$dir = $root . rtrim($path, '/');
if (str_ends_with($path, '/') && is_file("$dir/index.php")) return false;
if (str_ends_with($path, '/') && is_file("$dir/index.html")) return $asIs();
if (!is_file("$root/index.php")) return false;
$_SERVER['SCRIPT_NAME'] = $_SERVER['PHP_SELF'] = '/index.php';
$_SERVER['SCRIPT_FILENAME'] = "$root/index.php";
unset($_SERVER['PATH_INFO'], $_SERVER['ORIG_PATH_INFO']);
chdir($root);
require "$root/index.php";
`;

/**
 * PHP file passed to the site's PHP as auto_prepend_file (spike d). It adds the live-reload
 * script to full HTML pages only, and a "PHP error: Open log" bar after a fatal error.
 * Never touches JSON, downloads, redirects, XHR, HEAD, or responses with their own Content-Length.
 * STACKFIZZ_LOG_URL (process environment of PHP) is the editor link that opens this site's log.
 * It runs once per request: the built-in server prepends it to the router and again to the script
 * the router hands back.
 */
export const INJECT_PHP = `<?php
// Stackfizz PHP Server: live reload for local development. Generated; changes are overwritten.
if (defined('STACKFIZZ_INJECTED')) return;
define('STACKFIZZ_INJECTED', true);
// "Deprecated" notices go to the site's log, not the page: older projects on a newer PHP still look right.
// Real errors and warnings still show. A framework that sets its own error handler replaces this one.
set_error_handler(static function (int $no, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $no)) return false;
    error_log("PHP Deprecated:  $message in $file on line $line");
    return true;
}, E_DEPRECATED | E_USER_DEPRECATED);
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
