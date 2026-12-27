# Клиент «Шесть городов»

Из каталога frontend выполните `npm ci` и `npm start`. Для production-сборки используйте `npm run build`. Настройка API описана в [инструкции проекта](../Workflow.md).

Клиент использует [маршруты сервера](../specification/specification.yml). Преобразование данных находится в src/adapters.ts, запросы в src/store/action.ts.

- POST /users/register — регистрация с необязательным аватаром.
- POST и GET /users/login — вход и восстановление сессии. POST /users/logout — выход.
- GET и POST /offers — список и создание. GET, PATCH и DELETE /offers/{id} — карточка, редактирование и удаление.
- GET /offers/premium?city=Paris — премиальные предложения города.
- GET и POST /offers/{id}/comments — отзывы и добавление отзыва.
- GET /favorites, PUT и DELETE /favorites/{id} — избранное.
