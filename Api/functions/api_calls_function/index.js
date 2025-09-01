'use strict';

// Import the Catalyst SDK for Node.js to interact with Catalyst services.
const catalyst = require('zcatalyst-sdk-node');

// Node.js built-in module to parse URLs and query parameters.
const url = require('url');

/**
 * Main function that handles HTTP requests for doctor consultation actions.
 * It supports:
 * - GET /orders?status=pending  → Fetches consultation orders (optionally filtered by status)
 * - POST /orders/{id}/complete → Marks a consultation order as completed
 *
 * @param {import('http').IncomingMessage} req  The HTTP request object
 * @param {import('http').ServerResponse} res   The HTTP response object
 */
module.exports = async (req, res) => {
	const parsedUrl = url.parse(req.url, true); // Parse the URL to extract path and query parameters
	const path = parsedUrl.pathname;
	const query = parsedUrl.query;

	// Initialize Catalyst app using the incoming request and response
 	const catalystApp = catalyst.initialize(req, res);

	// Get a reference to the Catalyst Data Store service
	const datastore = catalystApp.datastore();

	try {
		// Handle GET /orders?status=pending
		if (req.method === 'GET' && path === '/orders') {
			// Fetch all consultation rows from the DoctorConsultations table
			const rows = await datastore.table('DoctorConsultation').getAllRows();

			// Check if a status filter is provided (e.g., pending/completed)
			const status = query.status;

			// Filter rows by status if provided, otherwise return all
			const filtered = status ? rows.filter(r => r.status === status) : rows;

			// Map the rows to only return relevant fields in the response
			const result = filtered.map(r => ({
				id: r.ROWID,
				customerName: r.customer_name,
				phone: r.customer_phone,
				itemName: r.item_name
			}));

			// Respond with the filtered consultation orders as JSON
			res.writeHead(200, { 'Content-Type': 'application/json' });
			res.write(JSON.stringify(result));
			return res.end();
		}

		// Handle POST /orders/{id}/complete
		if (req.method === 'POST' && path.startsWith('/orders/') && path.endsWith('/complete')) {
			// Extract the order ID from the URL path
			const parts = path.split('/');
			const id = parts[2]; // URL format: /orders/{id}/complete

			// If no ID is found, return a 400 Bad Request error
			if (!id) {
				res.writeHead(400, { 'Content-Type': 'application/json' });
				res.write(JSON.stringify({ error: 'Missing order ID in path' }));
				return res.end();
			}

			// Update the consultation status to 'completed' using the provided ID
	await datastore.table('DoctorConsultations').updateRow({ ROWID: id, status: 'completed' });

			// Return a 204 No Content response indicating success without any body
			res.writeHead(204);
			return res.end();
		}

		// If no route matched, return 404 Not Found
		res.writeHead(404, { 'Content-Type': 'application/json' });
		res.write(JSON.stringify({ error: 'Not found' }));
		return res.end();
	} catch (err) {
		// Catch and log any errors that occur during processing
		console.error('Error in doctor_actions:', err);

		// Return a 500 Internal Server Error response
		res.writeHead(500, { 'Content-Type': 'application/json' });
		res.write(JSON.stringify({ error: err.message || 'Internal server error' }));
		return res.end();
	}
};
