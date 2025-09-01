// Import the Express web framework
const express = require('express');

// Import Catalyst SDK – this is needed to work with Zoho Catalyst services
const catalystSDK = require('zcatalyst-sdk-node');

// Create an Express app instance
const app = express();

// Use the built-in middleware to automatically parse JSON request bodies
app.use(express.json());

// Custom middleware to initialize Catalyst for each incoming request
app.use((req, res, next) => {
  // Initialize Catalyst SDK with the current request
  const catalyst = catalystSDK.initialize(req);

  // Store the initialized Catalyst object in response locals,
  // so we can access it easily in other route handlers
  res.locals.catalyst = catalyst;

  // Call next() to pass control to the next middleware or route
  next();
});

// GET API - Retrieves existing to-do tasks from the Catalyst Data Store
app.get('/all', async (req, res) => {
  try {
    // Access the Catalyst instance from response locals
    const { catalyst } = res.locals;

    // Read pagination parameters from the query string
    const page = parseInt(req.query.page);     // Current page number
    const perPage = parseInt(req.query.perPage); // Number of items per page

    // Access the ZCQL (Zoho Catalyst Query Language) service
    const zcql = catalyst.zcql();

    // Check if there are more items available (for infinite scrolling)
    const hasMore = await zcql
      .executeZCQLQuery(`SELECT COUNT(ROWID) FROM TodoItems`) // Count total rows
      .then((rows) =>
        parseInt(rows[0].TodoItems.ROWID) > page * perPage
      );

    // Fetch the current page of to-do items
    const todoItems = await zcql
      .executeZCQLQuery(
        `SELECT ROWID, Notes FROM TodoItems LIMIT ${(page - 1) * perPage + 1}, ${perPage}`
      )
      .then((rows) =>
        // Transform Catalyst response into a simpler JSON format
        rows.map((row) => ({
          id: row.TodoItems.ROWID,
          notes: row.TodoItems.Notes
        }))
      );

    // Send a success response with fetched tasks
    res.status(200).send({
      status: 'success',
      data: {
        todoItems,
        hasMore
      }
    });
  } catch (err) {
    // If anything goes wrong, log the error and return a 500 response
    console.log(err);
    res.status(500).send({
      status: 'failure',
      message: "We're unable to process the request."
    });
  }
});

// POST API - Creates a new to-do task
app.post('/add', async (req, res) => {
  try {
    // Extract 'notes' from the request body (submitted by frontend)
    const { notes } = req.body;

    // Get the Catalyst instance
    const { catalyst } = res.locals;

    // Access the 'TodoItems' table in Catalyst Data Store
    const table = catalyst.datastore().table('TodoItems');

    // Insert a new row into the table with the notes provided
    const { ROWID: id } = await table.insertRow({ Notes: notes });

    // Return the newly created task details
    res.status(200).send({
      status: 'success',
      data: {
        todoItem: {
          id,
          notes
        }
      }
    });
  } catch (err) {
    console.log(err);
    res.status(500).send({
      status: 'failure',
      message: "We're unable to process the request."
    });
  }
});

// DELETE API - Deletes a specific to-do task by ID
app.delete('/:ROWID', async (req, res) => {
  try {
    // Extract the task ID from the URL
    const { ROWID } = req.params;

    // Get the Catalyst instance
    const { catalyst } = res.locals;

    // Access the 'TodoItems' table
    const table = catalyst.datastore().table('TodoItems');

    // Delete the row with the given ID
    await table.deleteRow(ROWID);

    // Return a success message confirming deletion
    res.status(200).send({
      status: 'success',
      data: {
        todoItem: {
          id: ROWID
        }
      }
    });
  } catch (err) {
    console.log(err);
    res.status(500).send({
      status: 'failure',
      message: "We're unable to process the request."
    });
  }
});

// Export the Express app so it can be mounted or started elsewhere
module.exports = app;
