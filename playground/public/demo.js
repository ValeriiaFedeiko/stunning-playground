const variant = new URLSearchParams(location.search).get('variant');
if (variant === 'renamed') document.querySelector('button').textContent = 'Create task';
document.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  if (variant === 'broken') return;
  const input = document.querySelector('input');
  if (!input.value.trim()) return;
  const item = document.createElement('li');
  const label = document.createElement('label');
  const checkbox = document.createElement('input'); checkbox.type = 'checkbox';
  const text = document.createElement('span'); text.textContent = input.value;
  label.append(checkbox, text); item.append(label); document.querySelector('ul').append(item);
  document.querySelector('#empty').hidden = true; input.value = '';
});
