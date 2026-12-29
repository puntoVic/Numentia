namespace CalculoMental.Domain.Sesiones;

/// <summary>Lo que el niño tiene que averiguar: una casilla del enunciado o qué lado vale más.</summary>
public enum Incognita
{
    Resultado,      // 7 + 3 = ?
    PrimerTermino,  // ? + 3 = 10
    SegundoTermino, // 7 + ? = 10
    Signo,          // 8 + 5 ? 11
}
