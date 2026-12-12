// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ConfirmPanel } from './ConfirmPanel';
import { demoModel, ids } from '../../../../demo/seed-data/company';

afterEach(cleanup);

test('adding a backup on Payment deployment saves a confirmed user requirement', () => {
  const onSave = vi.fn();
  render(<ConfirmPanel model={demoModel} onSave={onSave} onRemove={() => {}} />);
  fireEvent.change(screen.getByLabelText('Needed by'), { target: { value: ids.payDeploy } });
  fireEvent.change(screen.getByLabelText('Kind'), { target: { value: 'owner' } });
  fireEvent.change(screen.getByLabelText('Add'), { target: { value: ids.priya } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      nodeId: ids.payDeploy,
      kind: 'owner',
      options: [ids.alex, ids.sarah, ids.priya],
      source: 'user',
      confirmed: true,
    }),
  );
});

test('Confirm on an inferred requirement saves it as confirmed', () => {
  const onSave = vi.fn();
  render(<ConfirmPanel model={demoModel} onSave={onSave} onRemove={() => {}} />);
  fireEvent.click(screen.getAllByRole('button', { name: 'Confirm' })[0]);
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ confirmed: true, source: 'user' }));
});

test('only inferred requirements offer Confirm', () => {
  render(<ConfirmPanel model={demoModel} onSave={() => {}} onRemove={() => {}} />);
  // 7 requirements in the demo model, 1 confirmed (the owner one).
  expect(screen.getAllByRole('button', { name: 'Confirm' })).toHaveLength(6);
});

test('Remove on a user-confirmed requirement calls onRemove with its key', () => {
  const onRemove = vi.fn();
  render(<ConfirmPanel model={demoModel} onSave={() => {}} onRemove={onRemove} />);
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  expect(onRemove).toHaveBeenCalledWith({ nodeId: ids.payDeploy, kind: 'owner' });
});

test('the option list matches the kind: owner offers people, knowledge offers documents', () => {
  render(<ConfirmPanel model={demoModel} onSave={() => {}} onRemove={() => {}} />);
  fireEvent.change(screen.getByLabelText('Kind'), { target: { value: 'knowledge' } });
  const opts = Array.from((screen.getByLabelText('Add') as HTMLSelectElement).options).map((o) => o.text);
  expect(opts).toContain('Deploy guide');
  expect(opts).not.toContain('Alex');
});
