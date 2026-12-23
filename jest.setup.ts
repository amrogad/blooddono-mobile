import '@/i18n';
import mockSafeArea from 'react-native-safe-area-context/jest/mock';

jest.mock('react-native-safe-area-context', () => mockSafeArea);
