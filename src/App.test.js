import { render, screen } from '@testing-library/react';
import App from './App';

test('renders app header', () => {
  render(<App />);
  const headerElement = screen.getByText(/Lecture Voice-to-Notes Generator/i);
  expect(headerElement).toBeInTheDocument();
});
