import { render, screen } from '@testing-library/react-native';

import { TraitScale } from '@/features/breed-detail/components/trait-scale';

describe('TraitScale', () => {
  it('exposes the score as text and as an accessible value', async () => {
    await render(<TraitScale label="Energy" value={4} max={5} valueText="4 out of 5" />);
    const scale = screen.getByLabelText('Energy, 4 out of 5');
    expect(scale.props.accessibilityValue).toEqual({ min: 0, max: 5, now: 4 });
    expect(screen.getByText('4 out of 5')).toBeTruthy();
  });

  it('renders "Not available" for missing scores', async () => {
    await render(<TraitScale label="Barking" value={null} max={5} valueText={null} />);
    expect(screen.getByLabelText('Barking, Not available')).toBeTruthy();
  });
});
