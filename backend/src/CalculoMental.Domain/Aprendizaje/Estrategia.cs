namespace CalculoMental.Domain.Aprendizaje;

/// <summary>Camino mental que se espera que use el niño para resolver un problema.</summary>
public enum Estrategia
{
    Subitizacion,         // ver cuántos hay sin contar
    CalculoDirecto,       // 5 + 3, 14 - 4: sin pasar por la decena
    ComplementosDel10,    // 7 + ? = 10
    Dobles,               // 6 + 6
    CasiDobles,           // 7 + 6 = 6 + 6 + 1
    PasarPorLaDecena,     // 8 + 5 = 8 + 2 + 3; 14 - 6 = 14 - 4 - 2
    DescomponerPorPartes, // 67 + 25 = 67 + 20 + 5
    Compensacion,         // 8 + 5 = 10 + 3: lo que gana uno lo pierde el otro
    Comparacion,          // 8 + 6 o 7 + 8: el 8 empata, y 7 es más que 6
    DescubrirRegla,       // 6 → 8 y 1 → 3: suma 2
}
