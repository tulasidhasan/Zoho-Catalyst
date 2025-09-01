// Import the Catalyst SDK for Node.js, which allows interaction with Catalyst services.
const catalyst = require('zcatalyst-sdk-node');

// Export the main function that will be executed when the event is triggered.
// This follows the FaaS (Function as a Service) model.
module.exports = async (event, context) => {
    // Extract the raw event data. This contains the actual event payload sent by the system.
    const raw = event.getRawData();

    // Initialize the Catalyst app using the context of this execution.
    // This provides access to Catalyst components like Data Store.
    const catalystApp = catalyst.initialize(context);

    // Get the Data Store service from the Catalyst app instance.
    const datastore = catalystApp.datastore();

    // Fetch all existing rows from the 'ItemSKU' table.
    // This table contains the list of valid SKUs that we care about.
    const skuRows = await datastore.table('ItemSKU').getAllRows();

    // Create a Set of valid SKUs for quick lookup (Set has O(1) average time for `has()` checks).
    const skuSet = new Set(skuRows.map(row => row.sku));

    // Iterate through each event in the payload (if any events exist).
    for (const ev of (raw.events || [])) {
        // Extract the sales order object from the event.
        const order = ev.data.salesorder || {};

        // Extract the list of line items in this order. Each item represents a product.
        const items = order.line_items || [];

        // Process each line item in the order.
        for (const item of items) {
            // Check if the item's SKU is not in our valid SKU list.
            if (!skuSet.has(item.sku)) {
                // If not valid, skip it and log a message for debugging or tracking.
                console.log(
                  `Skipping consult for order ${order.salesorder_id}, item ${item.sku} — SKU not in ItemSKU table`
                );
                continue; // Move to the next item.
            }

            // If SKU is valid, attempt to insert a consultation record for this item.
            try {
                await datastore.table('DoctorConsultations').insertRow({
                    order_id:       order.salesorder_id,   // Unique ID of the order
                    order_number:   order.salesorder_number, // Human-readable order number
                    order_date:     order.date,            // Date of the order
                    sku:            item.sku,              // SKU of the product
                    item_name:      item.name,             // Name of the product
                    quantity:       item.quantity,         // Quantity ordered
                    customer_name:  order.customer_name,   // Name of the customer
                    customer_phone: order.billing_address && order.billing_address.phone, // Customer phone (if exists)
                    status:         'pending'              // Initial status of the consultation
                });

                // Log success
                console.log(`Inserted consult record for order ${order.salesorder_id}, item ${item.sku}`);
            } catch (err) {
                // If an error occurs during insert, log the error.
                console.error(`Error inserting consult record for order ${order.salesorder_id}, item ${item.sku}:`, err);
            }
        }
    }

    // Signal that the function has completed successfully.
    context.closeWithSuccess();
};
