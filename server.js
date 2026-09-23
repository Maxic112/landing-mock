'use strict';

/*
 * Standalone Nextcloud-looking login page — single entry point.
 *
 * This is a decoy / camouflage front for a VPN node: to an outside scanner the
 * host looks like an ordinary Nextcloud instance whose visitor is not logged in.
 *
 * Deliberate properties:
 *   - The login form never authenticates anyone: POST /login always answers with
 *     an "unauthorized" result.
 *   - Submitted usernames and passwords are read off the socket and discarded.
 *     They are never stored, forwarded or written to the log. Only method, path
 *     and status are logged.
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');

// Emulated Nextcloud version — kept in sync with the copied assets.
const NC_VERSION = '33.0.4.1';
const NC_VERSION_STRING = '33.0.4';

const MIME = {
	'.html': 'text/html; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.webp': 'image/webp',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.ico': 'image/x-icon',
	'.woff2': 'font/woff2',
	'.woff': 'font/woff',
	'.txt': 'text/plain; charset=utf-8'
};

function log(req, status) {
	// Never log the body or query — only the bare request line.
	const at = new Date().toISOString();
	console.log(`${at} ${req.method} ${req.url.split('?')[0]} ${status}`);
}

// Common Nextcloud security headers, so responses look the part.
function baseHeaders(extra) {
	return Object.assign({
		'X-Content-Type-Options': 'nosniff',
		'X-Frame-Options': 'SAMEORIGIN',
		'X-Robots-Tag': 'noindex, nofollow',
		'Referrer-Policy': 'no-referrer',
		'X-Powered-By': 'PHP/8.4.21'
	}, extra || {});
}

function send(req, res, status, body, headers) {
	res.writeHead(status, baseHeaders(headers));
	if (req.method === 'HEAD' || body === null) {
		res.end();
	} else {
		res.end(body);
	}
	log(req, status);
}

function sendFile(req, res, absPath, status) {
	fs.readFile(absPath, (err, data) => {
		if (err) {
			return send(req, res, 500, 'Internal Server Error', { 'Content-Type': 'text/plain' });
		}
		const type = MIME[path.extname(absPath).toLowerCase()] || 'application/octet-stream';
		send(req, res, status || 200, data, { 'Content-Type': type });
	});
}

function sendJson(req, res, status, obj) {
	send(req, res, status, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8' });
}

function redirect(req, res, location) {
	send(req, res, 302, null, { Location: location });
}

// Drain a request body without keeping it (cap the size so nobody can flood us).
function discardBody(req, done) {
	let size = 0;
	req.on('data', (chunk) => {
		size += chunk.length;
		if (size > 64 * 1024) {
			req.destroy();
		}
	});
	req.on('end', done);
	req.on('error', done);
}

// Resolve a static asset path inside PUBLIC_DIR, guarding against traversal.
function resolveStatic(urlPath) {
	const decoded = decodeURIComponent(urlPath.split('?')[0]);
	const rel = path.normalize(decoded).replace(/^(\.\.[/\\])+/, '');
	const abs = path.join(PUBLIC_DIR, rel);
	if (abs !== PUBLIC_DIR && !abs.startsWith(PUBLIC_DIR + path.sep)) {
		return null;
	}
	return abs;
}

// A path that looks like a Nextcloud public share link.
function isShareLink(pathname) {
	return /^\/(index\.php\/)?s\/[^/]+/.test(pathname);
}

const server = http.createServer((req, res) => {
	const pathname = req.url.split('?')[0];

	// Nextcloud status endpoint — scanners hit this to fingerprint the instance.
	if (pathname === '/status.php') {
		return sendJson(req, res, 200, {
			installed: true,
			maintenance: false,
			needsDbUpgrade: false,
			version: NC_VERSION,
			versionstring: NC_VERSION_STRING,
			edition: '',
			productname: 'Nextcloud',
			extendedSupport: false
		});
	}

	// Public share links: pretend the shared file is gone.
	if (isShareLink(pathname)) {
		return sendFile(req, res, path.join(PUBLIC_DIR, '404.html'), 404);
	}

	// The login page itself.
	if (pathname === '/login') {
		if (req.method === 'POST') {
			// Simulate processing, then always reject. Credentials are discarded.
			return discardBody(req, () => {
				setTimeout(() => {
					sendJson(req, res, 401, { status: 'error', message: 'Wrong login or password.' });
				}, 400 + Math.floor(Math.random() * 400));
			});
		}
		if (req.method === 'GET' || req.method === 'HEAD') {
			return sendFile(req, res, path.join(PUBLIC_DIR, 'index.html'), 200);
		}
		return send(req, res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD, POST' });
	}

	// Passkey / WebAuthn entry point used by the page — always no device.
	if (pathname === '/login/webauthn/start' && req.method === 'POST') {
		return discardBody(req, () => {
			sendJson(req, res, 401, { status: 'error', message: 'No devices are registered for this account.' });
		});
	}

	// Static assets.
	if (req.method === 'GET' || req.method === 'HEAD') {
		if (pathname === '/') {
			return redirect(req, res, '/login');
		}
		const abs = resolveStatic(pathname);
		if (abs) {
			return fs.stat(abs, (err, stat) => {
				if (!err && stat.isFile()) {
					return sendFile(req, res, abs, 200);
				}
				// Any other unknown path: behave like an unauthenticated Nextcloud
				// and bounce the visitor to the login screen.
				return redirect(req, res, '/login');
			});
		}
	}

	// Everything else (unknown path, other methods) → login.
	return redirect(req, res, '/login');
});

server.listen(PORT, HOST, () => {
	console.log(`Nextcloud decoy listening on http://${HOST}:${PORT}`);
});

// Graceful shutdown for container stop signals.
for (const sig of ['SIGTERM', 'SIGINT']) {
	process.on(sig, () => server.close(() => process.exit(0)));
}
