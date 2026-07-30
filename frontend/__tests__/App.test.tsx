/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.useFakeTimers();

afterEach(() => {
  jest.clearAllTimers();
});

test('renders correctly', async () => {
  let component: ReactTestRenderer.ReactTestRenderer | null = null;

  await ReactTestRenderer.act(() => {
    component = ReactTestRenderer.create(<App />);
  });

  await ReactTestRenderer.act(() => {
    jest.runAllTimers();
  });

  expect(component).toBeTruthy();
});