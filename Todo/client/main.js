let page = 1;
window.todoItems = [];
let hasMore = false;

window.onload = () => {
    getTodos();
    toggleCreateTaskBtn('');
};

// GET API - Fetch existing to-do items
function getTodos() {
    $.ajax({
        url: `/server/todo_app_function/all?page=${page}&perPage=200`,
        success: function (data) {
            const {
                data: { todoItems: newItems, hasMore: more }
            } = data;

            window.todoItems = [
                ...new Map(
                    [...window.todoItems, ...newItems].map(item => [item.id, item])
                ).values()
            ];
            window.hasMore = more;
            renderTodo();
        },
        error: function (err) {
            console.log(err);
        },
        complete: function () {
            $('#infinite-scroll-loader').removeClass('dB').addClass('dN');
            $('#page-loader').removeClass('dF').addClass('dN');
            $('#layout').removeClass('dN').addClass('dB');
        }
    });
}

function onMouseEnter(element) {
    const id = element.id;
    const delBtn = $(`#${id}-del`);
    if (delBtn && delBtn.attr('data-deleting')) {
        delBtn.removeClass('dN').addClass('dB');
    }
}

function onMouseLeave(element) {
    const id = element.id;
    const delBtn = $(`#${id}-del`);
    if (delBtn && delBtn.attr('data-deleting')) {
        delBtn.removeClass('dB').addClass('dN');
    }
}

function onNotesChange(element) {
    toggleCreateTaskBtn($(`#${element.id}`).val());
}

function toggleCreateTaskBtn(value) {
    $('#create-task-btn').attr('disabled', !value);
}

// DELETE API - Delete a to-do item
function deleteTodo(id) {
    $(`#${id}-del`).attr({
        disabled: true,
        'data-deleting': true,
        class: 'dN'
    });
    $(`#${id}-del-loader`).removeClass('dN').addClass('dB');

    $.ajax({
        method: 'DELETE',
        url: `/server/todo_app_function/${id}`,
        success: function () {
            todoItems = todoItems.filter(obj => obj.id !== id);
            renderTodo();
        },
        error: function (err) {
            console.log(err);
            $(`#${id}-del`).attr({
                disabled: false,
                'data-deleting': false,
                class: 'dB'
            });
            $(`#${id}-del-loader`).removeClass('dB').addClass('dN');
        }
    });
}

function renderTodo() {
    if (!todoItems.length) {
        $('#tasks').html(
            `<div class='p-20 dF jC-center'>
                <p class='text-info text-16'>No tasks available, Create a new task.</p>
            </div>`
        );
    } else {
        let html = '';
        todoItems.forEach((item, index) => {
            html += `
                <div class='task' id="${item.id}" onmouseenter="onMouseEnter(this)" onmouseleave="onMouseLeave(this)">
                    <p class='task__no'>${index + 1})</p>
                    <p class='task__title'>${item.notes}</p>
                    <div class='loader--xs dN' id="${item.id}-del-loader"></div>
                    <button id="${item.id}-del" class="dN" onclick="deleteTodo('${item.id}')" data-deleting="false">
                        <svg class='task__btn' fill='none' stroke='currentColor' viewBox='0 0 24 24' xmlns='http://www.w3.org/2000/svg'>
                            <path stroke-linecap='round' stroke-linejoin='round' stroke-width='2'
                                d='M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6
                                m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16' />
                        </svg>
                    </button>
                </div>`;
        });

        $('#tasks').html(html);

        const observer = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting && hasMore) {
                page += 1;
                $('#tasks').append(`
                    <div class="dF jC-center my-5" id="infinite-scroll-loader">
                        <div class="loader--sm"></div>
                    </div>
                `);
                getTodos();
            }
        });

        observer.observe(document.getElementById(todoItems[todoItems.length - 1].id));
    }
}

// POST API - Create a new to-do item
function createTodo(event) {
    event.preventDefault();
    const notes = $('#notes').val();
    $('#notes').attr({ readOnly: true });
    $('#create-task-btn').attr('disabled', true);
    $('#create-task-btn-loader').removeClass('dN').addClass('dB');

    $.ajax({
        method: 'POST',
        contentType: 'application/json',
        url: '/server/todo_app_function/add',
        data: JSON.stringify({ notes }),
        success: function (data) {
            const {
                data: { todoItem }
            } = data;
            todoItems = [todoItem, ...todoItems];
            renderTodo();
        },
        error: function (error) {
            console.log(error);
        },
        complete: function () {
            $('#notes')
                .attr({ readOnly: false })
                .val('');
            $('#create-task-btn-loader').removeClass('dB').addClass('dN');
        }
    });

    return false;
}
