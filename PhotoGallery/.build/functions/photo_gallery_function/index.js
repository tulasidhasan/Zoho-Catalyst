'use strict';

/*
 * Photo Gallery Function
 * ----------------------
 * This function provides HTTP endpoints for uploading photos and listing uploaded photos
 * using Zoho Catalyst Stratus. It runs on Node.js and demonstrates handling multipart form-data,
 * streaming file uploads to object storage, and returning JSON responses.
 *
 * Endpoints:
 *  1. POST /api/upload   - Accepts a form-data upload of an image file, stores it in Stratus,
 *                          and returns its public URL.
 *  2. GET  /api/images   - Lists all images in the bucket and returns an array of metadata.
 *
 * The function also handles CORS, HTTP method routing, and error handling.
 */

// Import core Node.js modules:
const fs = require('fs');       // File system operations: reading, streaming, deleting files
const path = require('path');   // Utilities for working with file and directory paths
const os = require('os');       // Operating system utilities (not used in this example)

// External libraries:
const formidable = require('formidable');        // Parse incoming multipart/form-data (file uploads)
const catalyst = require('zcatalyst-sdk-node');  // Zoho Catalyst SDK for accessing Stratus object storage

/**
 * Entry point for the Catalyst function. This async function is invoked for every HTTP request.
 *
 * @param {import('http').IncomingMessage} req - The incoming HTTP request object.
 * @param {import('http').ServerResponse} res - The HTTP response object.
 */
module.exports = async (req, res) => {
  // ---------------------------------------------------------------------------
  // Handle CORS (Cross-Origin Resource Sharing) so that browser-based clients
  // on any origin can call this function.
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Short-circuit for HTTP OPTIONS method (preflight request).
  // Respond with '204 No Content' to indicate CORS headers are accepted.
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Wrap main logic in try/catch to handle unexpected errors gracefully.
  try {
    // Extract HTTP method (GET, POST, etc.) and URL path from the request.
    const { method, url } = req;
    // === POST /api/upload ===
    // This block handles new photo uploads sent as multipart/form-data.
    if (method === 'POST' && url === '/api/upload') {
      // Bucket configuration: name identifies the Stratus bucket,
      // and bucketUrl is the public base URL for serving objects.
      const bucketName = "tulasiphotobucket";
      const bucketUrl = "https://tulasiphotobucket-development.zohostratus.com";

      // If bucketName is not set, return HTTP 500 to indicate server misconfiguration.
      if (!bucketName) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Environment variable BUCKET_NAME is not set' }));
        return;
      }

      // Parse the multipart/form-data to extract uploaded fields and files.
      // We wrap the callback-based parse() in a Promise so we can use async/await.
      const form = formidable({ keepExtensions: true });
      const [fields, files] = await new Promise((resolve, reject) => {
        form.parse(req, (err, fields, files) => {
          if (err) {
            reject(err);
          } else {
            resolve([fields, files]);
          }
        });
      });

      // The 'image' field should contain the uploaded file(s).
      let uploaded = files.image;
      if (!uploaded) {
        // If no file was provided under 'image', return HTTP 400 Bad Request.
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'No image file provided under field name "image"'
          })
        );
        return;
      }

      // Formidable may return an array if multiple files are uploaded;
      // here we only care about the first one.
      const imageFile = Array.isArray(uploaded) ? uploaded[0] : uploaded;

      // Determine the temporary file path on disk and original filename.
      // Note: depending on the Formidable version, the property may be 'filepath' or 'path'.
      const tempPath = imageFile.filepath || imageFile.path;
      if (!tempPath) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({ error: 'Invalid file upload: missing temporary file path' })
        );
        return;
      }

      // Determine a user-friendly name for the image, falling back to the temp file name.
      const originalName =
        imageFile.originalFilename ||
        imageFile.newFilename ||
        path.basename(tempPath);

      // Initialize the Catalyst SDK with the current HTTP request context.
      // This gives us access to Stratus for object storage operations.
      const catalystApp = catalyst.initialize(req);
      const stratus = catalystApp.stratus();
      const bucket = stratus.bucket(bucketName);

      // Build a unique object key by prefixing the original filename with a timestamp.
      const key = `${Date.now()}_${originalName}`;

      // Create a read stream from the temporary file and upload it to Stratus.
      const readStream = fs.createReadStream(tempPath);
      await bucket.putObject(key, readStream, { overwrite: true });

      // Since this is a public bucket, we can construct the public URL directly.
      const signed_url = bucketUrl ? `${bucketUrl}/${key}` : '';

      // Remove the temporary file to free disk space.
      fs.unlink(tempPath, () => {});

      // Respond with basic JSON containing the image ID and URLs.
      const originalUrl = signed_url;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          id: key,
          signedUrl: signed_url,
          originalUrl: originalUrl
        })
      );
      return;
    }

    // === GET /api/images ===
    // This block returns a JSON array of all images stored in the bucket.
    if (method === 'GET' && url === '/api/images') {
      // Same bucket configuration as above.
      const bucketName = "tulasiphotobucket";
      const bucketUrl = "https://tulasiphotobucket-development.zohostratus.com";

      if (!bucketName) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({ error: 'Environment variable BUCKET_NAME is not set' })
        );
        return;
      }

      // Initialize Catalyst and select the same bucket.
      const catalystApp = catalyst.initialize(req);
      const stratus = catalystApp.stratus();
      const bucket = stratus.bucket(bucketName);

      // Use the SDK to list objects (one page of results).
      const { contents = [] } = await bucket.listPagedObjects();
      console.log('Fetched bucket contents:', contents);

      // Build an array of image metadata to return to the client.
      const images = [];
      for (const obj of contents) {
        // Each object record contains keyDetails.key (the object name in the bucket).
        const key = obj.keyDetails.key;
        // Use object_url if provided by the SDK, otherwise construct from bucketUrl.
        const url =
          obj.object_url || (bucketUrl ? `${bucketUrl}/${key}` : '');

        images.push({
          id: key,
          url: url,
          originalUrl: url,
          filename: path.basename(key),
          uploadedAt: obj.last_modified
        });
      }

      // Send the array of image metadata as JSON.
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(images));
      return;
    }

    // ----------------------------------------------------------------------------
    // If the request path does not match any of the above routes, return 404.
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  } catch (error) {
    // If any error was thrown during processing, log it and return HTTP 500.
    console.error('Error in photo_gallery_function:', error);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({ error: error.message || 'Internal Server Error' })
    );
  }
};
