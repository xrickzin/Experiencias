/* global jest */
// Complementa o jestSetup do gesture-handler: registra a simulação do detector nativo também pelo
// nome do módulo. Pelo caminho relativo do jestSetup ela às vezes não se aplica (conforme a ordem em
// que o Jest resolve os arquivos), e o componente nativo, que não existe nos testes, chega indefinido.
jest.mock('react-native-gesture-handler/src/v3/detectors/HostGestureDetector', () => require('react-native-gesture-handler/src/mocks/hostDetector'));
