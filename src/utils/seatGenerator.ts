import { Seat, EventItem } from '../types';

export function generateSeatsForEvent(event: EventItem): Seat[] {
  const seats: Seat[] = [];
  const rows = ['A', 'B', 'C', 'D', 'E', 'F'];
  const seatsPerRow = 10;

  // Distribute tiers across rows
  // A, B -> tier 0 (VIP if available)
  // C, D -> tier 1 (Gold/Plat)
  // E, F -> tier 2 or 3 (Silver)
  const tierCount = event.tiers.length;

  rows.forEach((row, rowIndex) => {
    let tierIndex = 0;
    if (rowIndex <= 1) {
      tierIndex = 0;
    } else if (rowIndex <= 3) {
      tierIndex = Math.min(1, tierCount - 1);
    } else {
      tierIndex = Math.min(2, tierCount - 1);
    }

    const tier = event.tiers[tierIndex] || event.tiers[0];

    for (let seatNum = 1; seatNum <= seatsPerRow; seatNum++) {
      const seatId = `${row}-${seatNum}`;
      // Deterministically seed some reserved seats so it looks authentic and active
      const hash = (event.id.charCodeAt(3) || 1) * 7 + rowIndex * 13 + seatNum * 17;
      const isReserved = (hash % 4 === 0) || (rowIndex === 0 && seatNum === 5);

      seats.push({
        id: seatId,
        row,
        number: seatNum,
        tierId: tier.id,
        price: tier.price,
        status: isReserved ? 'reserved' : 'available',
      });
    }
  });

  return seats;
}

export function formatCurrency(amount: number, currency: string = 'SAR', lang: 'ar' | 'en' = 'ar'): string {
  if (amount === 0) {
    return lang === 'ar' ? 'مجاناً' : 'FREE';
  }
  if (lang === 'ar') {
    switch (currency) {
      case 'SAR':
        return `${amount.toLocaleString('ar-SA')} ر.س`;
      case 'USD':
        return `${amount.toLocaleString('ar-SA')} دولار`;
      case 'AED':
        return `${amount.toLocaleString('ar-SA')} د.إ`;
      case 'EGP':
      case 'ج.م':
        return `${amount.toLocaleString('ar-SA')} ج.م`;
      default:
        return `${amount} ${currency}`;
    }
  } else {
    switch (currency) {
      case 'SAR':
        return `${amount.toLocaleString()} SAR`;
      case 'USD':
        return `$${amount.toLocaleString()}`;
      case 'AED':
        return `${amount.toLocaleString()} AED`;
      case 'EGP':
      case 'ج.م':
        return `${amount.toLocaleString()} EGP`;
      default:
        return `${amount} ${currency}`;
    }
  }
}
