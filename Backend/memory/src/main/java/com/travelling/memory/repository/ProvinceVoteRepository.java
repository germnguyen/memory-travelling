package com.travelling.memory.repository;

import com.travelling.memory.domain.ProvinceVote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Repository
public interface ProvinceVoteRepository extends JpaRepository<ProvinceVote, UUID> {

    Optional<ProvinceVote> findByUserIdAndProvinceId(UUID userId, Integer provinceId);

    long countByProvinceId(Integer provinceId);

    @Query("SELECT pv.province.id FROM ProvinceVote pv WHERE pv.user.id = :userId")
    Set<Integer> findVotedProvinceIdsByUserId(@Param("userId") UUID userId);

    @Query("SELECT pv.province.id, COUNT(pv) FROM ProvinceVote pv GROUP BY pv.province.id")
    List<Object[]> countVotesGroupedByProvince();
}
