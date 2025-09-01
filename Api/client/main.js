document.addEventListener('DOMContentLoaded', () => {
    const ordersTableBody = document.querySelector('#orders-table tbody');
    const loadingEl = document.getElementById('loading');
    const noOrdersEl = document.getElementById('no-orders');
    const refreshBtn = document.getElementById('refresh-button');
    let currentStatus = 'pending';
    const pendingTab = document.getElementById('pending-tab');
    const completedTab = document.getElementById('completed-tab');

    pendingTab.addEventListener('click', () => {
        currentStatus = 'pending';
        pendingTab.classList.add('active');
        completedTab.classList.remove('active');
        fetchOrders();
    });

    completedTab.addEventListener('click', () => {
        currentStatus = 'completed';
        completedTab.classList.add('active');
        pendingTab.classList.remove('active');
        fetchOrders();
    });

    async function fetchOrders() {
        loadingEl.style.display = 'block';
        noOrdersEl.textContent = currentStatus === 'pending' ? 'No pending orders.' : 'No completed orders.';
        noOrdersEl.style.display = 'none';
        ordersTableBody.innerHTML = '';

        try {
            const response = await fetch(`/server/api_calls_function/orders?status=${currentStatus}`);
            if (!response.ok) throw new Error('Failed to fetch orders');
            const orders = await response.json();
            if (!orders.length) {
                noOrdersEl.style.display = 'block';
            } else {
                orders.forEach(order => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td>${order.id}</td>
                        <td>${order.customerName}</td>
                        <td>${order.phone}</td>
                        <td>${order.itemName}</td>
                        <td><button class="btn btn-sm btn-success complete-btn" data-id="${order.id}">Completed</button></td>
                    `;
                    ordersTableBody.appendChild(tr);
                });
            }
        } catch (err) {
            alert(err.message);
        } finally {
            loadingEl.style.display = 'none';
        }
    }

    async function markCompleted(orderId, button) {
        button.disabled = true;
        try {
            const resp = await fetch(`/server/api_call_function/orders/${orderId}/complete`, { method: 'POST' });
            if (!resp.ok) throw new Error('Failed to complete order');
            const row = button.closest('tr');
            row.remove();
            if (!ordersTableBody.children.length) {
                noOrdersEl.style.display = 'block';
            }
        } catch (err) {
            alert(err.message);
            button.disabled = false;
        }
    }

    ordersTableBody.addEventListener('click', e => {
        if (e.target.matches('.complete-btn')) {
            const orderId = e.target.dataset.id;
            markCompleted(orderId, e.target);
        }
    });

    refreshBtn.addEventListener('click', fetchOrders);

    fetchOrders();
});
